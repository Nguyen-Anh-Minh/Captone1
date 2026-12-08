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
    sector: str | None = None                      # both sides: sector of the canonical skill (ADR-0008); None = cross-sector
    alias: bool = False                            # candidate side: the CV wrote an alias ("JS"), not the name


class OkfRelation(BaseModel):
    """One edge of the skill ontology (Core table skill_relations)."""
    model_config = ConfigDict(populate_by_name=True)
    from_: str = Field(alias="from")
    to: str
    relation: Literal["IMPLIES", "SIMILAR", "PREREQUISITE"]
    weight: float


class OkfExperienceEntry(BaseModel):
    start: int                                      # months since year 0, half-open [start, stop)
    stop: int
    text: str = ""                                  # PII-masked text of that entry (role, organisation, duties)


class OkfQualification(BaseModel):
    kind: Literal["DEGREE", "MAJOR", "CERTIFICATION", "LICENSE"]
    name: str
    requirement: Literal["REQUIRED", "PREFERRED"] = "REQUIRED"


class OkfCandidate(BaseModel):
    skills: list[OkfSkill]
    experience_months: int = 0
    # DATED = work periods read (experience_entries); NONE_DECLARED = the CV itself says it has no work experience;
    # UNDATED = an experience section exists but no period could be read; UNKNOWN = no experience section was read
    # (missing, unrecognised heading, unreadable layout). Only DATED and NONE_DECLARED are evidence.
    experience_state: Literal["DATED", "NONE_DECLARED", "UNDATED", "UNKNOWN"] = "UNKNOWN"
    experience_entries: list[OkfExperienceEntry] = Field(default_factory=list)
    cv_readable: bool = True                        # False = nothing but a header was read: no evidence either way
    education: list[dict[str, Any]] = Field(default_factory=list)
    education_text: str = ""                        # PII-masked education section
    certification_text: str = ""                    # PII-masked certifications section
    projects_text: str = ""                         # PII-masked projects section (okf-2.2 bonus)
    text: str = ""                                  # PII-masked CV text


class OkfJob(BaseModel):
    skills: list[OkfSkill]
    experience_months: int = 0
    field: str = ""
    sector: str = ""
    title: str = ""
    text: str = ""
    qualifications: list[OkfQualification] | None = None  # None = structured requirements unavailable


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
    # okf-2 explanation (all optional so an OKF over HTTP that does not send them still validates).
    score_low: float | None = None
    score_high: float | None = None
    observed_score: float | None = None             # over criteria with data only; information, never for ranking
    evidence_coverage: float | None = None
    data_sufficiency: Literal["SUFFICIENT", "LIMITED", "INSUFFICIENT"] | None = None
    eligibility: Literal["REQUIREMENTS_MET", "REQUIREMENTS_NOT_MET", "VERIFICATION_REQUIRED",
                         "INSUFFICIENT_DATA"] | None = None
    eligibility_reasons: list[str] | None = None
    criteria: list[dict[str, Any]] | None = None
    limitations: list[str] | None = None
    partial_skills: list[str] | None = None
    unverified_skills: list[str] | None = None
    method: dict[str, Any] | None = None
    base_score: float | None = None                 # okf-2.2: score before the bonus
    bonus: dict[str, Any] | None = None             # okf-2.2: {points, cap, items[{kind, points, reason}]}
