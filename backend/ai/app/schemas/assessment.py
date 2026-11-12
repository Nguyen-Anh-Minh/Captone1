"""Internal contract for AI-generated assessment question banks (Core grades; the model never scores)."""
from __future__ import annotations

import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

OptionKey = Literal["A", "B", "C", "D"]


class AssessmentBankRequest(BaseModel):
    skillName: str = Field(min_length=1, max_length=120)
    category: str | None = Field(default=None, max_length=40)


class GeneratedQuestion(BaseModel):
    level: int = Field(ge=1, le=5)
    competencyCode: str = Field(pattern=r"^[A-Z][A-Z0-9_]{1,39}$")
    competencyName: str = Field(min_length=2, max_length=160)
    type: Literal["MCQ", "CODE_READING"]
    prompt: str = Field(min_length=8, max_length=600)
    codeSnippet: str | None = Field(default=None, max_length=1200)
    options: list[str] = Field(min_length=4, max_length=4)
    answer: OptionKey

    @field_validator("competencyCode", mode="before")
    @classmethod
    def code_shape(cls, code: object) -> object:
        """Models write codes like "git-basics" or "Nhánh"; reduce them to the stored A-Z0-9_ shape."""
        if not isinstance(code, str):
            return code
        ascii_code = unicodedata.normalize("NFKD", code).encode("ascii", "ignore").decode()
        cleaned = re.sub(r"[^A-Z0-9]+", "_", ascii_code.upper()).strip("_")
        if not cleaned or not cleaned[0].isalpha():
            cleaned = "C_" + cleaned
        return cleaned[:40] if len(cleaned) >= 2 else "C_" + cleaned

    @field_validator("answer", mode="before")
    @classmethod
    def answer_letter(cls, answer: object) -> object:
        return answer.strip().upper()[:1] if isinstance(answer, str) else answer

    @field_validator("options")
    @classmethod
    def options_are_distinct(cls, options: list[str]) -> list[str]:
        cleaned = [o.strip() for o in options]
        if any(not o or len(o) > 300 for o in cleaned):
            raise ValueError("each option must be 1-300 characters")
        if len({o.lower() for o in cleaned}) != 4:
            raise ValueError("options must be distinct")
        return cleaned


class GeneratedBank(BaseModel):
    questions: list[GeneratedQuestion] = Field(min_length=5, max_length=30)

    @model_validator(mode="before")
    @classmethod
    def drop_unusable_questions(cls, data: object) -> object:
        """One malformed question must not discard the other nineteen: keep the ones that validate."""
        if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
            return data
        kept = []
        for q in data["questions"]:
            try:
                kept.append(GeneratedQuestion.model_validate(q))
            except ValidationError:
                continue
        return {**data, "questions": kept}


class SolvedAnswer(BaseModel):
    index: int = Field(ge=0, le=29)
    answer: OptionKey


class SolvedBank(BaseModel):
    answers: list[SolvedAnswer] = Field(max_length=30)


class AssessmentBankResponse(BaseModel):
    questions: list[GeneratedQuestion]
    model: str
    promptVersion: str
