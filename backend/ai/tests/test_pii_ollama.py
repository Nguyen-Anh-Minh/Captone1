"""Second PII layer (local Ollama) used before every external LLM call. Synthetic text only, no real CV."""
import asyncio
import dataclasses
import json
import unicodedata
from typing import Any

import httpx
import pytest

from app.adapters.llm_gateway import CV_EXTRACTION, LlmCompletion, LlmGateway, describe_failure
from app.consumers.retry import is_transient
from app.core import pii
from app.core.pii import PiiMaskingUnavailable, mask_pii, mask_pii_for_llm
from app.schemas.llm import CvExtraction

_REAL_FIND = pii._ollama_find  # captured before the autouse fixture replaces it


class FakeProvider:
    def __init__(self):
        self.prompts: list[str] = []

    async def complete(self, prompt: str) -> LlmCompletion:
        self.prompts.append(prompt)
        return LlmCompletion(text='{"skills": ["Python"]}', model="fake-1")


class LogSpy:
    def __init__(self):
        self.calls: list[tuple[str, dict[str, Any]]] = []

    async def __call__(self, request_type: str, **kw: Any) -> None:
        self.calls.append((request_type, kw))


def _ollama_returns(monkeypatch, found: object) -> None:
    async def fake(text: str) -> object:
        return found
    monkeypatch.setattr(pii, "_ollama_find", fake)


def _ollama_down(monkeypatch) -> None:
    async def fake(text: str) -> dict:
        raise PiiMaskingUnavailable("down")
    monkeypatch.setattr(pii, "_ollama_find", fake)


def _mask(text: str, full_name: str | None = None) -> str:
    return asyncio.run(mask_pii_for_llm(text, full_name))


def _use_transport(monkeypatch, handler) -> None:
    """Real `_ollama_find` HTTP code, answered by `handler` instead of a server."""
    original = httpx.AsyncClient

    def client(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return original(*args, **kwargs)
    monkeypatch.setattr(pii.httpx, "AsyncClient", client)


# --- Regex layer: e-mail and profile links next to punctuation (root cause: the domain swallowed a final ".") ---

@pytest.mark.parametrize("raw, expected", [
    ("Liên hệ x.y@mail.com.", "Liên hệ [EMAIL]."),
    ("Mail: a@b.com.vn, phone later", "Mail: [EMAIL], phone later"),
    ("(email a_b+cv@gmail.com)", "(email [EMAIL])"),
    ("Email a@b.co;", "Email [EMAIL];"),
    ("Line one a@b.com\nLine two", "Line one [EMAIL]\nLine two"),
    ("ends with a@b.com", "ends with [EMAIL]"),
    ("Hỏi tại a@b.com? Hoặc c@d.org!", "Hỏi tại [EMAIL]? Hoặc [EMAIL]!"),
])
def test_email_keeps_following_punctuation(raw, expected):
    assert mask_pii(raw) == expected


@pytest.mark.parametrize("raw, expected", [
    ("Xem github.com/abc.", "Xem [SOCIAL]."),
    ("(https://linkedin.com/in/x-y), sau", "([SOCIAL]), sau"),
    ("fb https://facebook.com/a.b\nnext", "fb [SOCIAL]\nnext"),
])
def test_profile_link_keeps_following_punctuation(raw, expected):
    assert mask_pii(raw) == expected


# --- Ollama layer: replacing what the model found ---

def test_regex_runs_before_ollama_and_found_phrases_are_replaced(monkeypatch):
    seen: list[str] = []

    async def fake(text: str) -> dict:
        seen.append(text)
        return {"names": ["Tran Thi Binh"], "addresses": ["12 Le Loi, Hai Chau"]}
    monkeypatch.setattr(pii, "_ollama_find", fake)

    out = _mask("Mentor Tran Thi Binh, sống tại 12 Le Loi, Hai Chau. Mail x@y.com. Python")
    assert "x@y.com" not in seen[0]  # Ollama only sees regex-masked text
    assert out == "Mentor [NAME], sống tại [ADDRESS]. Mail [EMAIL]. Python"


@pytest.mark.parametrize("text", [
    "Trưởng nhóm: Phạm Thị Hồng Nhung. Python",     # with diacritics
    "Truong nhom: Pham Thi Hong Nhung. Python",     # without diacritics
    "TRƯỞNG NHÓM: PHẠM THỊ HỒNG NHUNG. Python",     # upper case
    "Trưởng nhóm: phạm  thị\nhồng nhung. Python",   # odd spacing / line break
])
def test_name_found_with_or_without_diacritics_and_case(monkeypatch, text):
    _ollama_returns(monkeypatch, {"names": ["Phạm Thị Hồng Nhung"], "addresses": []})
    out = _mask(text)
    assert "[NAME]" in out and "nhung" not in pii.fold(out) and out.endswith(". Python")


def test_model_answer_without_diacritics_still_masks_accented_text(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Do Quang Huy"], "addresses": ["45 Nguyen Van Linh, Da Nang"]})
    out = _mask("Đỗ Quang Huy sống ở 45 Nguyễn Văn Linh, Đà Nẵng. Java")
    assert out == "[NAME] sống ở [ADDRESS]. Java"


def test_decomposed_unicode_text_is_masked_without_leftover_marks(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Lê Thị Hà"], "addresses": []})
    text = unicodedata.normalize("NFD", "Lê Thị Hà, Python")  # PDFs often give NFD text
    assert _mask(text) == "[NAME], Python"


def test_whole_words_only(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Lan"], "addresses": []})
    assert _mask("Thailand, Lan, Landing page") == "Thailand, [NAME], Landing page"


def test_invented_or_noise_answers_change_nothing(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Không Có Thật", "[EMAIL]", "AB", "  "], "addresses": []})
    assert _mask("Mail x@y.com. Python") == "Mail [EMAIL]. Python"


def test_empty_lists_are_accepted_for_text_without_people(monkeypatch):
    _ollama_returns(monkeypatch, {"names": [], "addresses": []})
    assert _mask("Python, SQL, Docker") == "Python, SQL, Docker"


# --- Ollama answer format: anything but {"names": [str], "addresses": [str]} stops the call ---

@pytest.mark.parametrize("answer", [
    {},                                              # both keys missing
    {"names": ["A B C"]},                            # addresses missing
    {"names": "Nguyen Van A", "addresses": []},      # string instead of list
    {"names": None, "addresses": []},                # null
    {"names": ["Nguyen Van A", 5], "addresses": []}, # non-string item
    {"names": [], "addresses": {"a": 1}},            # object instead of list
    ["Nguyen Van A"],                                # not an object
    "Nguyen Van A",
    None,
])
def test_malformed_answer_fails_closed(monkeypatch, answer):
    _ollama_returns(monkeypatch, answer)
    with pytest.raises(PiiMaskingUnavailable):
        _mask("Nguyen Van A, Python")


@pytest.mark.parametrize("handler", [
    lambda request: httpx.Response(500),                                       # Ollama error
    lambda request: httpx.Response(404, json={"error": "model not found"}),    # model not pulled
    lambda request: httpx.Response(200, json={"response": "not json"}),        # broken answer
    lambda request: httpx.Response(200, json={"done": True}),                  # no "response" field
    lambda request: httpx.Response(200, text="<html>proxy</html>"),            # not JSON at all
])
def test_real_client_fails_closed_on_bad_responses(monkeypatch, handler):
    _use_transport(monkeypatch, handler)
    with pytest.raises(PiiMaskingUnavailable):
        asyncio.run(_REAL_FIND("Python"))


@pytest.mark.parametrize("error", [httpx.ConnectError, httpx.ConnectTimeout, httpx.ReadTimeout, httpx.RemoteProtocolError])
def test_real_client_fails_closed_on_timeout_and_lost_connection(monkeypatch, error):
    def handler(request: httpx.Request) -> httpx.Response:
        raise error("boom", request=request)
    _use_transport(monkeypatch, handler)
    with pytest.raises(PiiMaskingUnavailable):
        asyncio.run(_REAL_FIND("Python"))


def test_real_client_sends_a_json_request_and_returns_the_answer(monkeypatch):
    sent: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        sent.append(json.loads(request.content))
        return httpx.Response(200, json={"response": '{"names": ["A B C"], "addresses": []}'})
    _use_transport(monkeypatch, handler)
    assert asyncio.run(_REAL_FIND("text")) == {"names": ["A B C"], "addresses": []}
    assert sent[0]["format"] == "json" and sent[0]["stream"] is False and "<text>\ntext\n</text>" in sent[0]["prompt"]


# --- LLM Gateway: Gemini never sees text when the Ollama layer fails ---

@pytest.mark.parametrize("failure", ["down", "malformed"])
def test_gateway_sends_nothing_when_ollama_fails(monkeypatch, failure):
    if failure == "down":
        _ollama_down(monkeypatch)
    else:
        _ollama_returns(monkeypatch, {"names": "oops"})
    provider, log = FakeProvider(), LogSpy()
    with pytest.raises(PiiMaskingUnavailable) as err:
        asyncio.run(LlmGateway(provider, log).complete(CV_EXTRACTION, {"cv_text": "Nguyen Van A"}, CvExtraction,
                                                      request_type="CV_EXTRACT", ref_id="v1"))
    assert provider.prompts == []  # fail closed: the provider was never called
    _, kw = log.calls[0]
    assert kw["status"] == "FAILED" and kw["error_code"] == "PII_MASKING_UNAVAILABLE" and kw["llm_called"] is False
    assert "Ollama" in describe_failure(err.value)
    assert is_transient(err.value)  # background consumers retry later instead of dropping the job


def test_gateway_stops_when_ollama_times_out_mid_request(monkeypatch):
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)
    monkeypatch.setattr(pii, "_ollama_find", _REAL_FIND)
    _use_transport(monkeypatch, handler)
    provider = FakeProvider()
    with pytest.raises(PiiMaskingUnavailable):
        asyncio.run(LlmGateway(provider, LogSpy()).complete(CV_EXTRACTION, {"cv_text": "Nguyen Van A"}, CvExtraction,
                                                            request_type="CV_EXTRACT"))
    assert provider.prompts == []


def test_gateway_prompt_has_ollama_masking(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Le Van Cuong"], "addresses": []})
    provider = FakeProvider()
    asyncio.run(LlmGateway(provider, LogSpy()).complete(CV_EXTRACTION, {"cv_text": "Team lead LÊ VĂN CƯỜNG. Python"},
                                                        CvExtraction, request_type="CV_EXTRACT"))
    assert "CƯỜNG" not in provider.prompts[0] and "[NAME]" in provider.prompts[0]


def test_disabled_layer_keeps_regex_masking(monkeypatch):
    _ollama_down(monkeypatch)
    monkeypatch.setattr(pii, "settings", dataclasses.replace(pii.settings, pii_ollama_enabled=False))
    assert _mask("Mail x@y.com") == "Mail [EMAIL]"


def test_empty_text_skips_ollama(monkeypatch):
    _ollama_down(monkeypatch)
    assert _mask("   ") == "   "


def test_gemini_is_only_reachable_through_the_gateway():
    """Every Gemini call must pass LlmGateway.complete (which masks first): no other module may build the
    provider or call the Gemini endpoint directly."""
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]
    offenders = [
        str(p.relative_to(root)) for p in [*(root / "app").rglob("*.py"), *(root / "okf").rglob("*.py")]
        if p.name != "llm_gateway.py"
        and any(s in p.read_text(encoding="utf-8") for s in ("generativelanguage", "GeminiProvider", "._provider"))
    ]
    assert offenders == []


# --- Headings: drop only the heading words, never the personal data after them (regression) ---

@pytest.mark.parametrize("text, heading, answer", [
    ("Họ và tên Nguyễn Văn An\nPython", "Họ và tên", ["Họ và tên Nguyễn Văn An"]),
    ("Họ tên: Trần Văn Bình\nPython", "Họ tên:", ["Họ tên: Trần Văn Bình"]),
    ("Full name: John Smith\nPython", "Full name:", ["Full name: John Smith"]),
    ("Thông tin cá nhân: Nguyễn Văn An\nPython", "Thông tin cá nhân:", ["Thông tin cá nhân: Nguyễn Văn An"]),
    ("HỌ VÀ TÊN: NGUYỄN VĂN AN\nPython", "HỌ VÀ TÊN:", ["Họ Và Tên: Nguyễn Văn An"]),  # answer on the title-cased copy
    ("Full name: John Smith\nPython", "Full name:", ["Full name", "John Smith"]),        # heading returned alone
])
def test_heading_is_kept_but_the_name_after_it_is_masked(monkeypatch, text, heading, answer):
    _ollama_returns(monkeypatch, {"names": answer, "addresses": []})
    out = _mask(text)
    assert out.startswith(heading) and "[NAME]" in out
    for leaked in ("Nguyễn Văn An", "NGUYỄN VĂN AN", "Trần Văn Bình", "John Smith"):
        assert leaked not in out
    assert out.endswith("\nPython")


@pytest.mark.parametrize("text, heading", [
    ("Họ và tên Nguyễn Văn An", "Họ và tên"),
    ("Họ tên: Trần Văn Bình", "Họ tên:"),
    ("Thông tin cá nhân: Nguyễn Văn An", "Thông tin cá nhân:"),
    ("HỌ VÀ TÊN: NGUYỄN VĂN AN", "HỌ VÀ TÊN:"),
])
def test_vietnamese_name_after_heading_is_masked_even_if_the_model_finds_nothing(text, heading):
    out = _mask(text)  # autouse fixture: model answers empty lists, the family-name rule must still catch it
    assert out == f"{heading} [NAME]"


@pytest.mark.parametrize("heading", ["HỌ VÀ TÊN", "Họ và tên", "PHẠM VI CÔNG VIỆC", "HỒ SƠ NĂNG LỰC", "Full name"])
def test_heading_alone_returned_as_a_name_is_not_masked(monkeypatch, heading):
    _ollama_returns(monkeypatch, {"names": [heading.title()], "addresses": []})
    assert _mask(f"{heading}: phát triển API") == f"{heading}: phát triển API"


# --- Family-name rule, ALL-CAPS handling, chunking, cache ---

@pytest.mark.parametrize("text, expected", [
    ("Tình nguyện cùng chị ĐỖ MỸ LINH tại Quảng Nam.", "Tình nguyện cùng chị [NAME] tại Quảng Nam."),
    ("Mentor Võ Thành Đạt hướng dẫn", "Mentor [NAME] hướng dẫn"),
    ("Liên hệ Le Quoc Bao, FPT", "Liên hệ [NAME], FPT"),
    ("Học tại THPT Lê Quý Đôn, Đà Nẵng", "Học tại THPT Lê Quý Đôn, Đà Nẵng"),   # school named after a person
    ("Làm việc tại TP. Hồ Chí Minh", "Làm việc tại TP. Hồ Chí Minh"),             # city, not a person
    ("Sống tại TP. Hồ Chí Minh", "Sống tại [ADDRESS]"),                           # where the person lives: masked
    ("PHẠM VI CÔNG VIỆC: API", "PHẠM VI CÔNG VIỆC: API"),                         # heading, not a person
])
def test_family_name_rule(text, expected):
    assert _mask(text) == expected


def test_caps_to_title_only_changes_all_caps_runs_and_keeps_length():
    src = "KỸ NĂNG: Python, SQL\nchị ĐỖ MỸ LINH, AWS"
    out = pii._caps_to_title(src)
    assert out == "Kỹ Năng: Python, SQL\nchị Đỗ Mỹ Linh, AWS" and len(out) == len(src)


def test_long_text_is_split_so_a_name_at_the_start_reaches_the_model(monkeypatch):
    seen: list[str] = []

    async def fake(text: str) -> dict:
        seen.append(text)
        return {"names": ["Kim Ngan Ha"] if "Kim Ngan Ha" in text else [], "addresses": []}
    monkeypatch.setattr(pii, "_ollama_find", fake)
    # distinct lines: identical consecutive lines would be compacted before chunking
    text = "Kim Ngan Ha\n" + "".join(f"Java Spring Boot MySQL project line {i}.\n" for i in range(400))
    out = _mask(text)
    assert len(seen) > 1 and all(len(c) <= pii.settings.ollama_chunk_chars for c in seen)
    assert out.startswith("[NAME]\n")


def test_same_text_is_not_sent_to_the_model_twice(monkeypatch):
    calls: list[str] = []

    async def fake(text: str) -> dict:
        calls.append(text)
        return {"names": [], "addresses": []}
    monkeypatch.setattr(pii, "_ollama_find", fake)
    _mask("Python và SQL")
    _mask("Python và SQL")
    assert len(calls) == 1


def test_single_word_skips_the_model(monkeypatch):
    _ollama_down(monkeypatch)
    assert _mask("Python") == "Python"


# --- Person vs school / company / place / personal address / skills (regression) ---
# Each case runs with several model proposals (nothing, the exact name, the whole clause, only the organisation or
# the place, an invented phrase). The code is the final judge, so the result must be the same for all of them.

DISAMBIGUATION = [
    ("Nguyễn Văn An làm việc tại FPT Software.",
     "[NAME] làm việc tại FPT Software.",
     [[], ["Nguyễn Văn An"], ["Nguyễn Văn An làm việc tại FPT Software"], ["FPT Software"]], []),
    ("Người hướng dẫn Trần Văn Bình tại Đại học Duy Tân.",
     "Người hướng dẫn [NAME] tại Đại học Duy Tân.",
     [[], ["Trần Văn Bình"], ["Người hướng dẫn Trần Văn Bình tại Đại học Duy Tân"], ["Đại học Duy Tân", "Duy Tân"]], []),
    ("Địa chỉ nhà riêng gần THPT Lê Quý Đôn.",
     "Địa chỉ nhà riêng [ADDRESS].",
     [[], ["Lê Quý Đôn"]], ["THPT Lê Quý Đôn"]),
    ("Nơi ở hiện tại: Đà Nẵng.",
     "Nơi ở hiện tại: [ADDRESS].",
     [[]], ["Đà Nẵng"]),
    ("Tôi cùng anh Lê Hoàng Nam xây dựng hệ thống cho Công ty TNHH Phần mềm Minh Long bằng Java.",
     "Tôi cùng anh [NAME] xây dựng hệ thống cho Công ty TNHH Phần mềm Minh Long bằng Java.",
     [[], ["Lê Hoàng Nam"], ["anh Lê Hoàng Nam xây dựng hệ thống cho Công ty TNHH Phần mềm Minh Long"],
      ["Minh Long"]], []),
    ("Học tại THPT Lê Quý Đôn, Đà Nẵng.",
     "Học tại THPT Lê Quý Đôn, Đà Nẵng.",
     [[], ["Lê Quý Đôn"], ["Học tại THPT Lê Quý Đôn"]], ["THPT Lê Quý Đôn, Đà Nẵng", "Đà Nẵng"]),
    ("Người hướng dẫn Lê Quý Đôn.",
     "Người hướng dẫn [NAME].",
     [[], ["Lê Quý Đôn"]], []),
    ("Đại học tại TP. Hồ Chí Minh.",
     "Đại học tại TP. Hồ Chí Minh.",
     [[], ["Đại học"], ["Hồ Chí Minh"]], ["TP. Hồ Chí Minh"]),
    ("Địa chỉ nhà riêng tại TP. Hồ Chí Minh.",
     "Địa chỉ nhà riêng tại [ADDRESS].",
     [[]], ["123 Đường Nguyễn Văn Linh, Quận 3"]),  # an invented address is ignored, the label rule masks the city
    ("Sống tại Đà Nẵng, mong muốn làm Backend với Node.js.",
     "Sống tại [ADDRESS], mong muốn làm Backend với Node.js.",
     [[]], ["Đà Nẵng"]),
    ("Kinh nghiệm IP address management, AWS, Docker tại Đà Nẵng.",
     "Kinh nghiệm IP address management, AWS, Docker tại Đà Nẵng.",
     [[]], ["Đà Nẵng"]),
]


@pytest.mark.parametrize("text, expected, name_answers, address_answer", DISAMBIGUATION)
def test_people_are_masked_and_professional_data_is_kept(monkeypatch, text, expected, name_answers, address_answer):
    for names in name_answers:
        pii._cache.clear()
        _ollama_returns(monkeypatch, {"names": names, "addresses": address_answer})
        assert _mask(text) == expected, f"model names={names}"


def test_name_next_to_an_institution_is_masked_elsewhere_in_the_same_text(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Lê Quý Đôn"], "addresses": []})
    out = _mask("Tốt nghiệp THPT Lê Quý Đôn. Người tham chiếu: thầy Lê Quý Đôn, 0905 123 456.")
    assert out.startswith("Tốt nghiệp THPT Lê Quý Đôn.") and out.count("Lê Quý Đôn") == 1
    assert "0905" not in out


def test_fine_grained_address_proposed_by_the_model_is_masked_even_with_a_school_name(monkeypatch):
    _ollama_returns(monkeypatch, {"names": [], "addresses": ["Ký túc xá Đại học Bách khoa, 268 Lý Thường Kiệt"]})
    assert _mask("Ở Ký túc xá Đại học Bách khoa, 268 Lý Thường Kiệt") == "Ở [ADDRESS]"


@pytest.mark.parametrize("phrase, parts", [
    ("Nguyễn Văn An làm việc tại FPT Software", ["Nguyễn Văn An"]),
    ("Người hướng dẫn Trần Văn Bình tại Đại học Duy Tân", ["Trần Văn Bình"]),
    ("THPT Lê Quý Đôn", []),
    ("Công ty TNHH Trần Anh", []),
    ("Nguyễn Văn An", ["Nguyễn Văn An"]),
    ("nguyen van an", ["nguyen van an"]),  # no organisation word: used whole, even lower case
])
def test_person_parts(phrase, parts):
    assert pii._person_parts(phrase) == parts


@pytest.mark.parametrize("text, proposal, expected", [
    # "tại" / "ở" alone never exempt a name
    ("Gửi hồ sơ tại Nguyễn Văn An, phòng nhân sự.", "Nguyễn Văn An", "Gửi hồ sơ tại [NAME], phòng nhân sự."),
    ("Họp nhóm ở Trần Thị Mai.", "Trần Thị Mai", "Họp nhóm ở [NAME]."),
    ("Đại học tại Hồ Chí Minh.", "Hồ Chí Minh", "Đại học tại [NAME]."),  # no "TP."/"tỉnh": treated as a person (safe side)
    # the same words as a place or a person, decided per occurrence
    ("Làm việc tại TP. Hồ Chí Minh cùng anh Hồ Chí Minh.", "Hồ Chí Minh",
     "Làm việc tại TP. Hồ Chí Minh cùng anh [NAME]."),
    ("Thực tập tại Công ty Trần Anh, mentor Trần Anh Tuấn.", "Trần Anh Tuấn",
     "Thực tập tại Công ty Trần Anh, mentor [NAME]."),
])
def test_place_and_organisation_exceptions_are_per_occurrence(monkeypatch, text, proposal, expected):
    _ollama_returns(monkeypatch, {"names": [proposal], "addresses": []})
    assert _mask(text) == expected


@pytest.mark.parametrize("text, proposal, expected", [
    # an organisation word earlier in the clause must not exempt a person after a connective
    ("Học Đại học cùng Nguyễn Văn An.", "Nguyễn Văn An", "Học Đại học cùng [NAME]."),
    ("Thực tập Công ty FPT với Trần Văn Bình.", "Trần Văn Bình", "Thực tập Công ty FPT với [NAME]."),
    ("Đại học Bách khoa Hồ Chí Minh.", "Hồ Chí Minh", "Đại học Bách khoa Hồ Chí Minh."),  # part of the school name
])
def test_organisation_exception_stops_at_connectives(monkeypatch, text, proposal, expected):
    _ollama_returns(monkeypatch, {"names": [proposal], "addresses": []})
    assert _mask(text) == expected


# --- Model input compaction (only consecutive, identical, non-sensitive lines) ---

def test_consecutive_identical_plain_lines_are_sent_once():
    text = "Dự án\n" + "Java, Spring Boot và MySQL.\n" * 50 + "Kết thúc"
    assert pii._compact_for_model(text) == "Dự án\nJava, Spring Boot và MySQL.\nKết thúc"


@pytest.mark.parametrize("line", [
    "Người hướng dẫn: Lê Quý Đôn",         # person label
    "Mentor Võ Thành Đạt hỗ trợ dự án",     # family-name match
    "Địa chỉ nhà riêng gần chợ Cồn",        # personal address label
    "KINH NGHIỆM LÀM VIỆC",                 # heading
    "Kỹ năng:",                             # section label
    "Liên hệ [EMAIL]",                      # masking token
])
def test_sensitive_or_structural_lines_are_never_compacted(line):
    text = f"{line}\n{line}\n{line}"
    assert pii._compact_for_model(text) == text


def test_repeated_lines_with_other_lines_between_are_kept():
    text = "Java\nPython\nJava\nPython"
    assert pii._compact_for_model(text) == text


def test_same_name_in_different_contexts_reaches_the_model_and_is_judged_per_occurrence(monkeypatch):
    seen: list[str] = []

    async def fake(text: str) -> dict:
        seen.append(text)
        return {"names": ["Lê Quý Đôn"], "addresses": []}
    monkeypatch.setattr(pii, "_ollama_find", fake)
    # no ":" after the label, so main's regex layer leaves the name for the model layer to judge
    text = ("Học tại THPT Lê Quý Đôn.\n" * 3 + "Báo cáo với người hướng dẫn Lê Quý Đôn.\n" * 2
            + "Học tại THPT Lê Quý Đôn.\n")
    out = _mask(text)
    assert "người hướng dẫn Lê Quý Đôn." in "".join(seen)  # the person context is not compacted away
    assert out.count("THPT Lê Quý Đôn") == 4                  # every school occurrence kept
    assert out.count("người hướng dẫn [NAME].") == 2         # every person occurrence masked


def test_masking_runs_on_the_whole_text_not_on_the_compacted_copy(monkeypatch):
    _ollama_returns(monkeypatch, {"names": ["Đinh Thị Thu"], "addresses": []})
    text = "Java, SQL.\n" * 20 + "Báo cáo cùng Đinh Thị Thu.\n" + "Java, SQL.\n" * 20
    out = _mask(text)
    assert out.count("Java, SQL.") == 40 and "Đinh Thị Thu" not in out


# --- Output cap and truncated answers ---

def test_truncated_answer_is_retried_on_two_halves(monkeypatch):
    calls: list[str] = []

    async def fake(text: str) -> dict:
        calls.append(text)
        if len(calls) == 1:
            raise pii.OllamaAnswerTruncated("cut")
        return {"names": ["Hồ Văn Tư"] if "Hồ Văn Tư" in text else [], "addresses": []}
    monkeypatch.setattr(pii, "_ollama_find", fake)
    out = _mask("Kỹ năng Java\nBáo cáo cho Hồ Văn Tư\nSQL\nDocker")
    assert len(calls) == 3 and "Hồ Văn Tư" not in out


def test_still_truncated_after_one_split_fails_closed_and_gemini_is_not_called(monkeypatch):
    async def fake(text: str) -> dict:
        raise pii.OllamaAnswerTruncated("cut")
    monkeypatch.setattr(pii, "_ollama_find", fake)
    provider = FakeProvider()
    with pytest.raises(PiiMaskingUnavailable):
        asyncio.run(LlmGateway(provider, LogSpy()).complete(CV_EXTRACTION, {"cv_text": "Java\nSQL\nDocker\nGit"},
                                                            CvExtraction, request_type="CV_EXTRACT"))
    assert provider.prompts == []


def test_real_client_reports_an_answer_cut_at_the_output_limit(monkeypatch):
    _use_transport(monkeypatch, lambda request: httpx.Response(
        200, json={"response": '{"names": ["Người", "Người"', "done_reason": "length"}))
    with pytest.raises(pii.OllamaAnswerTruncated):
        asyncio.run(_REAL_FIND("text"))


def test_real_client_sends_output_cap_and_keep_alive(monkeypatch):
    sent: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        sent.append(json.loads(request.content))
        return httpx.Response(200, json={"response": '{"names": [], "addresses": []}', "done_reason": "stop"})
    _use_transport(monkeypatch, handler)
    asyncio.run(_REAL_FIND("text"))
    assert sent[0]["options"]["num_predict"] == pii.settings.ollama_max_output_tokens
    assert sent[0]["keep_alive"] == pii.settings.ollama_keep_alive


def test_requests_to_ollama_are_limited_to_the_configured_concurrency(monkeypatch):
    running, peak = 0, 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal running, peak
        running += 1
        peak = max(peak, running)
        await asyncio.sleep(0.02)
        running -= 1
        return httpx.Response(200, json={"response": '{"names": [], "addresses": []}', "done_reason": "stop"})
    _use_transport(monkeypatch, handler)

    async def many():
        await asyncio.gather(*(_REAL_FIND(f"text {i}") for i in range(5)))
    asyncio.run(many())
    assert peak == pii.settings.ollama_concurrency == 1
