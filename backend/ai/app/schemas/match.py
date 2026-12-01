from __future__ import annotations

from pydantic import BaseModel, Field


class MatchRequest(BaseModel):
    cvVersionId: str
    jobId: str
    userId: str | None = None


class SimulatedSkill(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    sector: str | None = Field(default=None, max_length=64)


class SimulateRequest(BaseModel):
    """Career What-If (Core decides ownership and which skills; names are canonical skills from the dictionary)."""
    cvVersionId: str = Field(min_length=1, max_length=36)
    jobId: str = Field(min_length=1, max_length=36)
    addSkills: list[SimulatedSkill] = Field(min_length=1, max_length=10)
