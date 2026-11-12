"""AI-generated question bank for skills without a curated rubric.

The model writes the questions; Core grades them. Each generated answer key is cross-checked by a
second, independent solve: a question whose key the solver does not reproduce is dropped. A bank is
returned only when Level 1 keeps enough questions to place a student.
"""
from __future__ import annotations

import json

from ..adapters.llm_gateway import ASSESSMENT_BANK, ASSESSMENT_SOLVE, LlmGateway, LlmOutputInvalid
from ..schemas.assessment import AssessmentBankResponse, GeneratedBank, GeneratedQuestion, SolvedBank

QUESTIONS_PER_LEVEL = 3
# 20 questions is a long answer: give the model time, and one more try when the output is unusable.
GENERATION_TIMEOUT_S = 75.0
ATTEMPTS = 2


class BankTooWeak(Exception):
    """Too few questions survived validation to assess anyone."""


def consistent(questions: list[GeneratedQuestion], solved: SolvedBank) -> list[GeneratedQuestion]:
    """Keep only questions whose key the independent solve agrees with (unanswered = disagree)."""
    by_index = {a.index: a.answer for a in solved.answers}
    return [q for i, q in enumerate(questions) if by_index.get(i) == q.answer]


def select_per_level(questions: list[GeneratedQuestion], per_level: int = QUESTIONS_PER_LEVEL) -> list[GeneratedQuestion]:
    """At most `per_level` questions per level, one competency code per level (the first one seen)."""
    kept: list[GeneratedQuestion] = []
    codes: dict[int, tuple[str, str]] = {}
    for q in sorted(questions, key=lambda x: x.level):
        code = codes.setdefault(q.level, (q.competencyCode, q.competencyName))
        if sum(1 for k in kept if k.level == q.level) >= per_level:
            continue
        kept.append(q.model_copy(update={"competencyCode": code[0], "competencyName": code[1]}))
    if sum(1 for q in kept if q.level == 1) < per_level:
        raise BankTooWeak("Level 1 has too few verified questions")
    return kept


def public_view(questions: list[GeneratedQuestion]) -> str:
    """Questions without their keys, for the independent solve."""
    return json.dumps(
        [{"prompt": q.prompt, "code": q.codeSnippet, "options": q.options} for q in questions],
        ensure_ascii=False,
    )


async def generate_bank(gateway: LlmGateway, skill_name: str, category: str | None) -> AssessmentBankResponse:
    skill = f"{skill_name} ({category})" if category else skill_name
    questions = await _verified_questions_with_retry(gateway, skill)
    return AssessmentBankResponse(
        questions=questions,
        model=f"{ASSESSMENT_BANK.id}@{ASSESSMENT_BANK.version}+{ASSESSMENT_SOLVE.id}@{ASSESSMENT_SOLVE.version}",
        promptVersion=ASSESSMENT_BANK.version,
    )


async def _verified_questions_with_retry(gateway: LlmGateway, skill: str) -> list[GeneratedQuestion]:
    """A second try when the model output is unusable or too few keys survive the cross-check."""
    for attempt in range(1, ATTEMPTS + 1):
        try:
            return await _verified_questions(gateway, skill)
        except (BankTooWeak, LlmOutputInvalid):
            if attempt == ATTEMPTS:
                raise
    raise BankTooWeak("no attempt made")


async def _verified_questions(gateway: LlmGateway, skill: str) -> list[GeneratedQuestion]:
    bank = await gateway.complete(ASSESSMENT_BANK, {"skill": skill}, GeneratedBank, request_type="ASSESSMENT_BANK",
                                  timeout=GENERATION_TIMEOUT_S)
    solved = await gateway.complete(ASSESSMENT_SOLVE, {"questions": public_view(bank.questions)}, SolvedBank,
                                    request_type="ASSESSMENT_SOLVE", timeout=GENERATION_TIMEOUT_S)
    return select_per_level(consistent(bank.questions, solved))
