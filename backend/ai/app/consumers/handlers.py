"""Event handlers (Design §2.5). Idempotent: re-processing a message is safe.

Fast queue: CV parsing (rule-based, no LLM), job cache invalidation, CV purge.
LLM queue (CV_PIPELINE_PLAN P1/P3): CV highlights, assessment question banks, learning plans. Their results go
back as events; Core stores what it owns (rubrics, plans) and the AI Service stores what it owns (highlights).
A handler raises to get the runner's retry policy; `on_give_up` reports the final failure.
"""
from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

from ..adapters import cache, storage
from ..adapters.llm_gateway import LlmDisabled, LlmOutputInvalid, build_gateway, describe_failure, may_send_cv_content
from ..core.pii import mask_sections
from ..repositories import cv_repository
from ..repositories.ai_log_repository import log_ai
from ..services import cv_highlights
from ..services.assessment_bank import BankTooWeak, generate_bank
from ..services.cv_parser import PARSER_VERSION, CvParseError, ats_score, extract_text, parse_cv
from ..services.learning_plan import MODEL_TAG as PLAN_MODEL_TAG, generate_plan
from ..services.skill_normalizer import skill_dictionary
from .retry import PermanentError, is_transient

log = logging.getLogger("consumer")

Publish = Callable[[str, dict[str, Any]], Awaitable[None]]
Handler = Callable[[dict[str, Any], Publish], Awaitable[None]]
GiveUp = Callable[[dict[str, Any], BaseException, Publish], Awaitable[None]]

NO_AI = "Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được nội dung này."


@dataclass(frozen=True)
class Subscription:
    queue: str
    routing_key: str
    handler: Handler
    group: str = "fast"  # "fast" | "llm"
    on_give_up: GiveUp | None = None


def queue_ms(event: dict[str, Any]) -> int | None:
    """Milliseconds since the business change that produced the event (outbox `occurredAt`), for P6."""
    raw = event.get("occurredAt")
    if not isinstance(raw, str):
        return None
    try:
        at = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    return max(0, int((datetime.now(timezone.utc) - at).total_seconds() * 1000))


# ---------------------------------------------------------------- CV parsing (fast)

async def handle_cv_uploaded(event: dict[str, Any], publish: Publish) -> None:
    started = time.perf_counter()
    vid = event["cvVersionId"]
    if not await cv_repository.claim_for_parsing(vid):
        return  # already processed or in progress (idempotency)

    source = await cv_repository.reusable_parse(vid)
    if source and not await _same_dictionary(source):
        source = None  # parsed with an older skill dictionary (e.g. before 0028 added sectors): parse again
    if source:  # same student re-uploaded an identical file (P5): reuse parse, masked copy and highlights
        await cv_repository.copy_parsed(vid, source)
        await cache.invalidate_cv(vid)
        await log_ai("CV_PARSE", status="SUCCESS", cache_hit=True, ref_id=vid, queue_ms=queue_ms(event),
                     latency_ms=int((time.perf_counter() - started) * 1000))
        await publish("cv.parsed", {"cvVersionId": vid, "status": "PARSED"})
        state = await cv_repository.parse_state(vid)
        if state and state[1].get("highlightsStatus") != "READY" and may_send_cv_content():
            await cv_repository.set_highlights_status(vid, "PENDING")
            await publish("cv.enrich.requested", {"cvVersionId": vid})
        return

    try:
        data = await storage.read_object(event["storageKey"])
        text = await asyncio.to_thread(extract_text, data, event["mimeType"])
        parsed, found = parse_cv(text, await skill_dictionary())
        # S1: the only CV text an LLM ever reads. Private sections dropped, the rest masked with the owner's name.
        parsed["masked"] = mask_sections(parsed["sections"], await cv_repository.owner_name(vid))
        enrich = may_send_cv_content() and bool(parsed["masked"])
        parsed["highlightsStatus"] = "PENDING" if enrich else "SKIPPED"
        await cv_repository.save_parsed(vid, parsed, found, ats_score(parsed["sections"], text))
        status = "PARSED"
    except CvParseError as e:
        await cv_repository.mark_failed(vid, str(e))
        status, enrich = "FAILED", False
    except Exception as exc:
        if is_transient(exc):
            await cv_repository.release(vid)  # retried by the runner (P4)
            raise
        log.exception("CV parsing failed for %s", vid)
        await cv_repository.mark_failed(vid, "Internal parsing error")
        status, enrich = "FAILED", False
    await cache.invalidate_cv(vid)
    await log_ai("CV_PARSE", status="SUCCESS" if status == "PARSED" else "FAILED", ref_id=vid,
                 latency_ms=int((time.perf_counter() - started) * 1000), queue_ms=queue_ms(event))
    await publish("cv.parsed", {"cvVersionId": vid, "status": status})
    if enrich:
        await publish("cv.enrich.requested", {"cvVersionId": vid})


async def _same_dictionary(source_version_id: str) -> bool:
    """True when the earlier parse was made with the current skill dictionary (cv_parser stores its fingerprint)."""
    state = await cv_repository.parse_state(source_version_id)
    return (bool(state) and state[1].get("dictionary") == (await skill_dictionary()).fingerprint
            and state[1].get("parser") == PARSER_VERSION)  # a parser fix (multi-column PDFs) must be picked up too


async def give_up_cv_uploaded(event: dict[str, Any], exc: BaseException, publish: Publish) -> None:
    vid = event["cvVersionId"]
    state = await cv_repository.parse_state(vid)
    if state and state[0] == "PARSED":
        return  # the parse itself finished; only a later step failed
    await cv_repository.mark_failed(vid, "Hệ thống tạm thời không đọc được tệp, vui lòng tải lại sau ít phút.")
    await publish("cv.parsed", {"cvVersionId": vid, "status": "FAILED"})


async def handle_job_changed(event: dict[str, Any], publish: Publish) -> None:
    # Job skills come from the HR form (job_skills). Embedding + OpenSearch indexing: TODO (SYS-03, SYS-06).
    await cache.invalidate_job(event["jobId"])


async def handle_cv_purged(event: dict[str, Any], publish: Publish) -> None:
    """Retention (S6): Core deleted the file; drop the extracted text and skills of that version."""
    await cv_repository.clear_parsed(event["cvVersionId"])
    await cache.invalidate_cv(event["cvVersionId"])


# ---------------------------------------------------------------- LLM work (background)

async def handle_cv_enrich(event: dict[str, Any], publish: Publish) -> None:
    """CV highlights in the background (P1): the profile page only reads the stored result."""
    vid = event["cvVersionId"]
    state = await cv_repository.parse_state(vid)
    if not state or state[0] != "PARSED" or state[1].get("highlightsStatus") == "READY":
        return
    parsed = state[1]
    if not may_send_cv_content():
        await cv_repository.set_highlights_status(vid, "SKIPPED")
        return
    name = await cv_repository.owner_name(vid)
    masked = parsed.get("masked") or mask_sections(parsed.get("sections", {}), name)  # CVs parsed before S1
    try:
        result = await cv_highlights.extract(build_gateway(), masked, name)
    except LlmDisabled:
        await cv_repository.set_highlights_status(vid, "SKIPPED")
        return
    await cv_repository.save_highlights(vid, result.model_dump())
    await publish("cv.enriched", {"cvVersionId": vid})


async def give_up_cv_enrich(event: dict[str, Any], exc: BaseException, publish: Publish) -> None:
    await cv_repository.set_highlights_status(event["cvVersionId"], "FAILED")


async def handle_assessment_bank(event: dict[str, Any], publish: Publish) -> None:
    """Question bank for one skill (only the skill name goes to the model)."""
    gateway = build_gateway()
    if not gateway.enabled:
        raise PermanentError(NO_AI)
    try:
        bank = await generate_bank(gateway, event["skillName"], event.get("category"))
    except (BankTooWeak, LlmOutputInvalid):
        raise PermanentError("AI chưa tạo được bộ câu hỏi đủ tin cậy cho kỹ năng này. Vui lòng thử lại sau ít phút.") from None
    await publish("assessment.bank.generated", {
        "jobId": event["jobId"], "skillId": event["skillId"], "model": bank.model,
        "questions": [q.model_dump() for q in bank.questions],
    })


async def handle_learning_plan(event: dict[str, Any], publish: Publish) -> None:
    gateway = build_gateway()
    if not gateway.enabled:
        raise PermanentError(NO_AI)
    plan = await generate_plan(gateway, event["skillName"], event.get("category"), int(event["targetLevel"]))
    await publish("learning.plan.generated", {
        "jobId": event["jobId"], "skillId": event["skillId"], "targetLevel": event["targetLevel"],
        "model": PLAN_MODEL_TAG, "plan": plan.model_dump(),
    })


async def report_job_failed(event: dict[str, Any], exc: BaseException, publish: Publish) -> None:
    reason = str(exc) if isinstance(exc, PermanentError) else describe_failure(exc)
    await publish("ai.job.failed", {"jobId": event["jobId"], "reason": reason[:300]})


SUBSCRIPTIONS: tuple[Subscription, ...] = (
    Subscription("ai.cv-uploaded", "cv.uploaded", handle_cv_uploaded, on_give_up=give_up_cv_uploaded),
    Subscription("ai.job-published", "job.published", handle_job_changed),
    Subscription("ai.job-updated", "job.updated", handle_job_changed),
    Subscription("ai.cv-purged", "cv.purged", handle_cv_purged),
    Subscription("ai.cv-enrich", "cv.enrich.requested", handle_cv_enrich, "llm", give_up_cv_enrich),
    Subscription("ai.assessment-bank", "assessment.bank.requested", handle_assessment_bank, "llm", report_job_failed),
    Subscription("ai.learning-plan", "learning.plan.requested", handle_learning_plan, "llm", report_job_failed),
)
