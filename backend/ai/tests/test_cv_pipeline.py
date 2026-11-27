"""CV pipeline (CV_PIPELINE_PLAN): masked copy, background highlights, reuse of identical uploads, retries,
background question banks / learning plans and their failure reports. Repositories and the LLM are faked."""
from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from app.consumers import handlers
from app.consumers.retry import PermanentError, TransientError, is_transient, next_attempt, retry_queue

SECTIONS = {
    "header": "Nguyễn Văn An\nan.nguyen@gmail.com | 0912 345 678",
    "summary": "Sinh viên CNTT, Nguyen Van An thích backend.",
    "projects": "Smart Career - Người hướng dẫn: ThS. Trần Thị B\nNestJS, MySQL",
    "references": "TS. Lê Văn C - 0905 111 222",
}


class Repo:
    def __init__(self, reusable=None, parsed=None):
        self.calls: list[tuple] = []
        self.reusable = reusable
        self.parsed = parsed

    async def claim_for_parsing(self, vid): return True
    async def reusable_parse(self, vid): return self.reusable
    async def copy_parsed(self, vid, src): self.calls.append(("copy", vid, src))
    async def owner_name(self, vid): return "Nguyễn Văn An"
    async def save_parsed(self, vid, parsed, found, ats): self.calls.append(("save", parsed))
    async def mark_failed(self, vid, err): self.calls.append(("failed", err))
    async def release(self, vid): self.calls.append(("release", vid))
    async def parse_state(self, vid): return ("PARSED", self.parsed or {})
    async def set_highlights_status(self, vid, s): self.calls.append(("status", s))
    async def save_highlights(self, vid, h): self.calls.append(("highlights", h))


@pytest.fixture
def wired(monkeypatch):
    published: list[tuple[str, dict]] = []

    async def publish(key, payload):
        published.append((key, payload))

    async def noop(*a, **k):
        return None

    monkeypatch.setattr(handlers.cache, "invalidate_cv", noop)
    monkeypatch.setattr(handlers, "log_ai", noop)
    monkeypatch.setattr(handlers.storage, "read_object", lambda key: asyncio.sleep(0, b"%PDF-"))
    monkeypatch.setattr(handlers, "extract_text", lambda data, mime: "x" * 300)
    monkeypatch.setattr(handlers, "parse_cv", lambda text, d: ({"sections": dict(SECTIONS)}, {1: "NestJS"}))
    monkeypatch.setattr(handlers, "ats_score", lambda s, t: 70)
    monkeypatch.setattr(handlers, "skill_dictionary", lambda: asyncio.sleep(0, SimpleNamespace(fingerprint="fp-now")))
    monkeypatch.setattr(handlers, "may_send_cv_content", lambda: True)
    return publish, published


def test_parse_stores_masked_copy_and_queues_highlights(monkeypatch, wired):
    publish, published = wired
    repo = Repo()
    monkeypatch.setattr(handlers, "cv_repository", repo)
    asyncio.run(handlers.handle_cv_uploaded({"cvVersionId": "v1", "storageKey": "k", "mimeType": "application/pdf"}, publish))

    parsed = next(c[1] for c in repo.calls if c[0] == "save")
    masked = parsed["masked"]
    assert set(masked) == {"summary", "projects"}  # header and references never kept for the LLM
    joined = "\n".join(masked.values())
    assert "Nguyen Van An" not in joined and "Trần Thị B" not in joined and "[NAME]" in joined
    assert parsed["highlightsStatus"] == "PENDING"
    assert [k for k, _ in published] == ["cv.parsed", "cv.enrich.requested"]


def test_identical_reupload_reuses_previous_parse(monkeypatch, wired):
    publish, published = wired
    repo = Repo(reusable="v0", parsed={"highlightsStatus": "READY", "dictionary": "fp-now",
                                       "parser": handlers.PARSER_VERSION})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    asyncio.run(handlers.handle_cv_uploaded({"cvVersionId": "v1", "storageKey": "k", "mimeType": "application/pdf"}, publish))
    assert repo.calls == [("copy", "v1", "v0")]
    assert published == [("cv.parsed", {"cvVersionId": "v1", "status": "PARSED"})]


def test_identical_reupload_parsed_by_an_older_parser_is_parsed_again(monkeypatch, wired):
    # A two-column CV parsed before PARSER_VERSION 2 was read as a header only: re-uploading it must re-read it.
    publish, published = wired
    repo = Repo(reusable="v0", parsed={"highlightsStatus": "READY", "dictionary": "fp-now"})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    asyncio.run(handlers.handle_cv_uploaded({"cvVersionId": "v1", "storageKey": "k", "mimeType": "application/pdf"}, publish))
    assert not any(c[0] == "copy" for c in repo.calls)
    assert any(c[0] == "save" for c in repo.calls)


def test_identical_reupload_parsed_with_an_older_dictionary_is_parsed_again(monkeypatch, wired):
    # ADR-0008: a doctor's CV parsed before the medical skills existed must not keep its IT-only result.
    publish, published = wired
    repo = Repo(reusable="v0", parsed={"highlightsStatus": "READY", "dictionary": "fp-old"})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    asyncio.run(handlers.handle_cv_uploaded({"cvVersionId": "v1", "storageKey": "k", "mimeType": "application/pdf"}, publish))
    assert not any(c[0] == "copy" for c in repo.calls)
    assert any(c[0] == "save" for c in repo.calls)


def test_transient_storage_failure_releases_the_version_for_retry(monkeypatch, wired):
    publish, published = wired
    repo = Repo()
    monkeypatch.setattr(handlers, "cv_repository", repo)

    async def down(key):
        raise ConnectionError("minio unreachable")

    monkeypatch.setattr(handlers.storage, "read_object", down)
    with pytest.raises(ConnectionError):
        asyncio.run(handlers.handle_cv_uploaded({"cvVersionId": "v1", "storageKey": "k", "mimeType": "x"}, publish))
    assert repo.calls == [("release", "v1")] and published == []


def test_enrich_saves_ai_highlights(monkeypatch, wired):
    publish, published = wired
    repo = Repo(parsed={"highlightsStatus": "PENDING", "masked": {"summary": "Backend"}})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    seen = {}

    async def extract(gateway, sections, name):
        seen["sections"] = sections
        return SimpleNamespace(model_dump=lambda: {"source": "AI"})

    monkeypatch.setattr(handlers.cv_highlights, "extract", extract)
    monkeypatch.setattr(handlers, "build_gateway", lambda: object())
    asyncio.run(handlers.handle_cv_enrich({"cvVersionId": "v1"}, publish))
    assert seen["sections"] == {"summary": "Backend"}
    assert ("highlights", {"source": "AI"}) in repo.calls
    assert published == [("cv.enriched", {"cvVersionId": "v1"})]


def test_enrich_is_skipped_when_cv_content_is_not_allowed(monkeypatch, wired):
    publish, _ = wired
    repo = Repo(parsed={"highlightsStatus": "PENDING", "masked": {"summary": "x"}})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    monkeypatch.setattr(handlers, "may_send_cv_content", lambda: False)
    asyncio.run(handlers.handle_cv_enrich({"cvVersionId": "v1"}, publish))
    assert repo.calls == [("status", "SKIPPED")]


def test_bank_without_ai_is_a_permanent_failure_reported_to_core(monkeypatch, wired):
    publish, published = wired
    monkeypatch.setattr(handlers, "build_gateway", lambda: SimpleNamespace(enabled=False))
    event = {"jobId": "j1", "skillId": 7, "skillName": "Docker"}
    with pytest.raises(PermanentError) as err:
        asyncio.run(handlers.handle_assessment_bank(event, publish))
    assert next_attempt(0, err.value) is None
    asyncio.run(handlers.report_job_failed(event, err.value, publish))
    assert published == [("ai.job.failed", {"jobId": "j1", "reason": handlers.NO_AI})]


def test_bank_result_goes_back_as_an_event(monkeypatch, wired):
    publish, published = wired
    monkeypatch.setattr(handlers, "build_gateway", lambda: SimpleNamespace(enabled=True))
    q = SimpleNamespace(model_dump=lambda: {"level": 1})

    async def bank(gateway, name, category):
        return SimpleNamespace(model="m", questions=[q])

    monkeypatch.setattr(handlers, "generate_bank", bank)
    asyncio.run(handlers.handle_assessment_bank({"jobId": "j1", "skillId": 7, "skillName": "Docker"}, publish))
    assert published == [("assessment.bank.generated", {"jobId": "j1", "skillId": 7, "model": "m", "questions": [{"level": 1}]})]


@pytest.mark.parametrize("exc, transient", [
    (TransientError(), True),
    (ConnectionError(), True),
    (SimpleNamespace(status=503), True),
    (SimpleNamespace(status=429), True),
    (SimpleNamespace(status=401), False),
    (PermanentError("x"), False),
    (ValueError("bad payload"), False),
    (RuntimeError("Gemini request timed out after 60s"), True),
])
def test_transient_classification(exc, transient):
    assert is_transient(exc) is transient


def test_retry_schedule_then_give_up():
    assert [next_attempt(n, TransientError()) for n in range(4)] == [1, 2, 3, None]
    assert retry_queue("ai.cv-enrich", 1) == "ai.cv-enrich.retry.30s"
    assert retry_queue("ai.cv-enrich", 3) == "ai.cv-enrich.retry.600s"


def test_queue_wait_from_outbox_time():
    assert handlers.queue_ms({}) is None
    assert handlers.queue_ms({"occurredAt": "2020-01-01T00:00:00.000Z"}) > 0


class RedisConnectionError(Exception):
    """Stands in for redis.exceptions.ConnectionError (not an OSError subclass)."""


class EndpointConnectionError(Exception):
    """Stands in for botocore's error when MinIO is unreachable."""


@pytest.mark.parametrize("exc", [
    RedisConnectionError("Error -2 connecting to redis:6379. Name or service not known."),
    EndpointConnectionError('Could not connect to the endpoint URL: "http://minio:9000/cvs/x"'),
])
def test_unreachable_services_are_transient(exc):
    assert is_transient(exc)


def test_give_up_never_undoes_a_finished_parse(monkeypatch, wired):
    publish, published = wired
    repo = Repo(parsed={"sections": {}})
    monkeypatch.setattr(handlers, "cv_repository", repo)
    asyncio.run(handlers.give_up_cv_uploaded({"cvVersionId": "v1"}, RuntimeError("x"), publish))
    assert repo.calls == [] and published == []
