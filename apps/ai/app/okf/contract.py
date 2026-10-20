"""
OKF input/output contract as assumed by the platform.

[TO BE CONFIRMED] Replace these models with the real OKF interface from the OKF
technical documentation. Only this file and OkfAdapter._map_* need to change;
MatchingService, the database and the API stay the same (Design §3.4).
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class OkfSkill(BaseModel):
    name: str
    proficiency: int | None = None                 # candidate side, 1-5
    requirement: Literal["REQUIRED", "PREFERRED"] | None = None  # job side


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
    version: str | None = None
