"""
OKF input/output contract (Design §3.4, docs/VERIFIED_HIRING_PLAN.md §3).

The team's OKF (backend/ai/okf) implements it. Only this file and OkfAdapter.build_input change when the contract
changes; MatchingService, the database and the API stay the same.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class OkfSkill(BaseModel):
    name: str
    proficiency: int | None = None                 # candidate side, 1-5
    # Candidate side: where the level comes from. ASSESSED (graded on a curated/reviewed bank) >
    # ASSESSED_UNREVIEWED (graded on an AI bank nobody reviewed yet) > DECLARED (self) > CV (no level).
    level_source: Literal["ASSESSED", "ASSESSED_UNREVIEWED", "DECLARED", "CV"] | None = None
    requirement: Literal["REQUIRED", "PREFERRED"] | None = None  # job side
    min_level: int | None = None                   # job side, 1-5


class OkfRelation(BaseModel):
    """One edge of the skill ontology (Core table skill_relations)."""
    model_config = ConfigDict(populate_by_name=True)
    from_: str = Field(alias="from")
    to: str
    relation: Literal["IMPLIES", "SIMILAR", "PREREQUISITE"]
    weight: float


class OkfCandidate(BaseModel):
    skills: list[OkfSkill]
    experience_months: int = 0
    education: list[dict[str, Any]] = Field(default_factory=list)
    text: str = ""                                  # PII-masked CV text


class OkfJob(BaseModel):
    skills: list[OkfSkill]
    experience_months: int = 0
    field: str = ""
    text: str = ""


class OkfInput(BaseModel):
    candidate: OkfCandidate
    job: OkfJob
    relations: list[OkfRelation] = Field(default_factory=list)


class OkfFactor(BaseModel):
    model_config = ConfigDict(extra="allow")
    type: str
    label: str
    value: Any = None


class OkfOutput(BaseModel):
    """Only `score` is mandatory; everything else is used only if OKF returns it."""
    model_config = ConfigDict(extra="allow")
    score: float
    scale_max: float | None = None                  # e.g. 1.0 or 100; needed to build display_score
    matched_skills: list[str] | None = None
    missing_skills: list[str] | None = None
    factors: list[OkfFactor] | None = None
    confidence: float | None = None                 # 0-1, share of the evidence that is verified
    version: str | None = None
