import asyncio
from typing import Any

import pytest

from app.adapters.llm_gateway import CV_EXTRACTION, LlmCompletion, LlmDisabled, LlmGateway, LlmOutputInvalid, build_gateway
from app.schemas.llm import CvExtraction


class FakeLlmProvider:
    """Records prompts and answers with a canned completion."""

    def __init__(self, text: str):
        self.text = text
        self.prompts: list[str] = []

    async def complete(self, prompt: str) -> LlmCompletion:
        self.prompts.append(prompt)
        return LlmCompletion(text=self.text, model="fake-1", tokens_in=120, tokens_out=40, cost_usd=0.0001)


class LogSpy:
    def __init__(self):
        self.calls: list[tuple[str, dict[str, Any]]] = []

    async def __call__(self, request_type: str, **kw: Any) -> None:
        self.calls.append((request_type, kw))


def extract(gateway: LlmGateway, cv_text: str, full_name: str | None = None) -> CvExtraction:
    return asyncio.run(gateway.complete(CV_EXTRACTION, {"cv_text": cv_text}, CvExtraction,
                                        request_type="CV_EXTRACT", full_name=full_name, ref_id="v1"))


def test_disabled_without_provider():
    gateway = LlmGateway(provider=None, log_usage=LogSpy())
    assert not gateway.enabled
    with pytest.raises(LlmDisabled):
        extract(gateway, "cv")


def test_build_gateway_stays_disabled_until_a_provider_is_implemented():
    assert not build_gateway().enabled


def test_masks_pii_before_the_prompt_leaves_the_service():
    provider = FakeLlmProvider('{"skills": ["Python"]}')
    extract(LlmGateway(provider, LogSpy()), "Nguyen Van A, a@b.com, 0912 345 678, Python", full_name="Nguyen Van A")
    prompt = provider.prompts[0]
    assert "a@b.com" not in prompt and "0912" not in prompt and "Nguyen Van A" not in prompt
    assert "[EMAIL]" in prompt and "[PHONE]" in prompt and "[NAME]" in prompt
    assert "<cv>" in prompt  # untrusted data stays inside the delimited block


def test_validates_output_and_logs_usage_without_cv_text():
    log = LogSpy()
    out = extract(LlmGateway(FakeLlmProvider('{"skills": ["Python"], "experience": [{"title": "Intern", "months": 3}]}'), log),
                  "secret cv text")
    assert out.skills == ["Python"] and out.experience[0].months == 3
    request_type, kw = log.calls[0]
    assert request_type == "CV_EXTRACT" and kw["status"] == "SUCCESS" and kw["llm_called"] is True
    assert kw["provider_model"] == "fake-1|cv-extraction@1"
    assert (kw["tokens_in"], kw["tokens_out"], kw["cost_usd"]) == (120, 40, 0.0001)
    assert "secret cv text" not in repr(log.calls)


@pytest.mark.parametrize("answer", ["not json", '{"experience": [{"months": -1}]}'])
def test_invalid_output_raises_and_is_logged_as_failed(answer):
    log = LogSpy()
    with pytest.raises(LlmOutputInvalid):
        extract(LlmGateway(FakeLlmProvider(answer), log), "cv")
    assert log.calls[0][1]["status"] == "FAILED"
    assert log.calls[0][1]["error_code"] == "LLM_OUTPUT_INVALID"
