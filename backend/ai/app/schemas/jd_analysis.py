"""Internal contract of the job-description analysis (employer job form, docs/VERIFIED_HIRING_PLAN.md §5)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class JdAnalysisRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=8000)
    requirements: str = Field(default="", max_length=8000)


class JdSkill(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    requirement: Literal["REQUIRED", "PREFERRED"]
    minLevel: int | None = Field(default=None, ge=1, le=5)
    reason: str = Field(default="", max_length=200)


class JdAnalysis(BaseModel):
    """What the model returns."""
    skills: list[JdSkill] = Field(default_factory=list, max_length=15)
    warnings: list[str] = Field(default_factory=list, max_length=5)
