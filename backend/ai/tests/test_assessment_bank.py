"""AI-generated assessment banks: only cross-checked questions reach Core."""
import asyncio
import json
from typing import Any

import pytest

from app.adapters.llm_gateway import LlmCompletion, LlmGateway
from app.schemas.assessment import GeneratedQuestion, SolvedBank
from app.services.assessment_bank import BankTooWeak, consistent, generate_bank, public_view, select_per_level


def q(level: int, answer: str = "A", code: str | None = None, n: int = 0) -> dict[str, Any]:
    return {
        "level": level, "competencyCode": code or f"LEVEL_{level}", "competencyName": f"Nhóm {level}",
        "type": "MCQ", "prompt": f"Câu hỏi level {level} số {n}?", "codeSnippet": None,
        "options": [f"a{n}", f"b{n}", f"c{n}", f"d{n}"], "answer": answer,
    }


def bank(per_level: int = 4) -> list[dict[str, Any]]:
    return [q(level, n=i) for level in range(1, 6) for i in range(per_level)]


class SeqProvider:
    def __init__(self, *texts: str):
        self.texts = list(texts)
        self.prompts: list[str] = []

    async def complete(self, prompt: str) -> LlmCompletion:
        self.prompts.append(prompt)
        return LlmCompletion(text=self.texts.pop(0), model="fake")


async def no_log(*_: Any, **__: Any) -> None:
    return None


def test_inconsistent_keys_are_dropped():
    questions = [GeneratedQuestion(**q(1, "A", n=i)) for i in range(3)]
    solved = SolvedBank(answers=[{"index": 0, "answer": "A"}, {"index": 1, "answer": "B"}])
    assert [x.prompt for x in consistent(questions, solved)] == [questions[0].prompt]


def test_select_keeps_three_per_level_with_one_competency_code():
    questions = [GeneratedQuestion(**q(1, code="A_CODE" if i == 0 else "OTHER", n=i)) for i in range(4)]
    questions += [GeneratedQuestion(**q(2, n=i)) for i in range(2)]
    kept = select_per_level(questions)
    assert [x.level for x in kept] == [1, 1, 1, 2, 2]
    assert {x.competencyCode for x in kept if x.level == 1} == {"A_CODE"}


def test_bank_without_enough_level_one_questions_is_refused():
    with pytest.raises(BankTooWeak):
        select_per_level([GeneratedQuestion(**q(1, n=i)) for i in range(2)] + [GeneratedQuestion(**q(2, n=i)) for i in range(3)])


def test_duplicate_options_are_rejected():
    bad = q(1)
    bad["options"] = ["x", "X", "y", "z"]
    with pytest.raises(ValueError):
        GeneratedQuestion(**bad)


def test_solver_never_sees_the_answer_key():
    view = public_view([GeneratedQuestion(**q(1, "C"))])
    assert '"answer"' not in view and "C" not in json.loads(view)[0].values()


def test_generate_bank_cross_checks_and_returns_verified_questions():
    questions = bank()
    answers = [{"index": i, "answer": "A" if i % 4 != 3 else "B"} for i in range(len(questions))]
    provider = SeqProvider(json.dumps({"questions": questions}), json.dumps({"answers": answers}))
    out = asyncio.run(generate_bank(LlmGateway(provider, log_usage=no_log), "Docker", "Tool"))
    assert [x.level for x in out.questions] == [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5]
    assert "<skill>Docker (Tool)</skill>" in provider.prompts[0]
    assert '"answer"' not in provider.prompts[1].rsplit("<questions>", 1)[1]


def test_learning_plan_refuses_links_so_no_invented_url_reaches_students():
    from app.schemas.learning_plan import PlanResource
    with pytest.raises(ValueError):
        PlanResource(type="DOCUMENTATION", name="Docs https://example.com")
    assert PlanResource(type="DOCUMENTATION", name="Tài liệu chính thức Docker").name


def test_learning_plan_prompt_carries_only_skill_and_level():
    from app.adapters.llm_gateway import LEARNING_PLAN
    text = LEARNING_PLAN.render(skill="Docker (Tool)", target_level="3")
    assert "<skill>Docker (Tool)</skill>" in text and "level 3/5" in text


def test_provider_schema_inlines_refs_and_drops_unsupported_keywords():
    from app.adapters.llm_gateway import provider_schema
    from app.schemas.assessment import GeneratedBank
    from app.schemas.learning_plan import LearningPlan

    def walk(node):
        assert "$ref" not in node and "$defs" not in node and "pattern" not in node and "anyOf" not in node
        for child in node.get("properties", {}).values():
            walk(child)
        if "items" in node:
            walk(node["items"])

    bank = provider_schema(GeneratedBank)
    walk(bank)
    question = bank["properties"]["questions"]["items"]
    assert question["properties"]["answer"]["enum"] == ["A", "B", "C", "D"]
    assert question["properties"]["codeSnippet"]["type"] == ["string", "null"]
    assert "maxItems" not in bank["properties"]["questions"] and "minimum" not in question["properties"]["level"]
    walk(provider_schema(LearningPlan))


def test_generation_retries_once_when_too_few_keys_survive():
    weak = bank()
    disagree = [{"index": i, "answer": "D"} for i in range(len(weak))]
    agree = [{"index": i, "answer": "A"} for i in range(len(weak))]
    provider = SeqProvider(json.dumps({"questions": weak}), json.dumps({"answers": disagree}),
                           json.dumps({"questions": weak}), json.dumps({"answers": agree}))
    out = asyncio.run(generate_bank(LlmGateway(provider, log_usage=no_log), "Git", None))
    assert len(out.questions) == 15 and len(provider.prompts) == 4


def test_one_malformed_question_does_not_discard_the_bank():
    from app.schemas.assessment import GeneratedBank
    good = bank()
    bad = {**good[0], "options": ["same", "same", "same", "same"]}
    parsed = GeneratedBank.model_validate({"questions": [bad, *good]})
    assert len(parsed.questions) == len(good)
    assert GeneratedBank.model_validate({"questions": [{**good[0], "competencyCode": "git-basics"}] + good[1:]}) \
        .questions[0].competencyCode == "GIT_BASICS"


def test_overlong_answer_is_trimmed_not_rejected():
    from app.adapters.llm_gateway import fit_to_schema
    from app.schemas.learning_plan import LearningPlan
    plan = {
        "summary": "x" * 900, "objectives": ["a1", "b2", "c3", "d4", "e5", "f6", "g7"],
        "steps": [{"title": "Bước", "detail": "Làm", "hours": 200}] * 3,
        "practiceProject": {"title": "Dự án", "description": "Mô tả", "acceptanceCriteria": ["ok1", "ok2"]},
        "resources": [{"type": "DOCUMENTATION", "name": "Tài liệu chính thức"}], "selfCheck": ["c1", "c2"],
    }
    parsed = LearningPlan.model_validate(fit_to_schema(plan, LearningPlan))
    assert len(parsed.summary) == 500 and len(parsed.objectives) == 6 and parsed.steps[0].hours == 80


def test_schema_refused_by_provider_is_retried_without_schema():
    from app.adapters.llm_gateway import GeminiProvider, LlmCompletion, ProviderRejected
    calls = []

    class Probe(GeminiProvider):
        async def _complete(self, prompt, response_schema, timeout, model=None):
            calls.append(response_schema)
            if response_schema is not None:
                raise ProviderRejected(400, "INVALID_ARGUMENT too many states")
            return LlmCompletion(text="{}", model="m")

    asyncio.run(Probe("k", "m").complete("p", {"type": "object"}))
    assert calls == [{"type": "object"}, None]


def test_overloaded_model_falls_back_to_the_next_one():
    from app.adapters.llm_gateway import GeminiProvider, LlmCompletion, ProviderRejected
    tried = []

    class Busy(GeminiProvider):
        async def _complete(self, prompt, response_schema, timeout, model=None):
            tried.append(model)
            if model == "main":
                raise ProviderRejected(503, "UNAVAILABLE overloaded")
            return LlmCompletion(text="{}", model=model)

    out = asyncio.run(Busy("k", "main", ("main", "backup")).complete("p"))
    assert tried == ["main", "backup"] and out.model == "backup"


def test_rejected_key_is_not_retried_on_other_models():
    from app.adapters.llm_gateway import GeminiProvider, ProviderRejected
    tried = []

    class Denied(GeminiProvider):
        async def _complete(self, prompt, response_schema, timeout, model=None):
            tried.append(model)
            raise ProviderRejected(403, "PERMISSION_DENIED")

    with pytest.raises(ProviderRejected):
        asyncio.run(Denied("k", "main", ("backup",)).complete("p"))
    assert tried == ["main"]
