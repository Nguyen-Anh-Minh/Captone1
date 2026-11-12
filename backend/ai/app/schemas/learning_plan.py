"""Internal contract for AI learning plans (one per skill and target level, cached by Core)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class LearningPlanRequest(BaseModel):
    skillName: str = Field(min_length=1, max_length=120)
    category: str | None = Field(default=None, max_length=40)
    targetLevel: int = Field(ge=1, le=5)


class PlanStep(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    detail: str = Field(min_length=2, max_length=600)
    hours: int = Field(ge=1, le=80)


class PracticeProject(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=2, max_length=800)
    acceptanceCriteria: list[str] = Field(min_length=2, max_length=6)


class PlanResource(BaseModel):
    type: Literal["DOCUMENTATION", "COURSE", "TUTORIAL", "PRACTICE", "BOOK", "COMMUNITY"]
    # A name only: no URL is accepted, so the plan cannot point students to invented links.
    name: str = Field(min_length=2, max_length=120)

    @field_validator("name")
    @classmethod
    def no_links(cls, name: str) -> str:
        if "://" in name or "www." in name.lower():
            raise ValueError("resource names must not contain links")
        return name


class LearningPlan(BaseModel):
    summary: str = Field(min_length=10, max_length=500)
    objectives: list[str] = Field(min_length=2, max_length=6)
    steps: list[PlanStep] = Field(min_length=3, max_length=8)
    practiceProject: PracticeProject
    resources: list[PlanResource] = Field(min_length=1, max_length=6)
    selfCheck: list[str] = Field(min_length=2, max_length=6)


class LearningPlanResponse(BaseModel):
    plan: LearningPlan
    model: str
