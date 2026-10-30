"""Expected LLM output shapes, validated by the LLM Gateway."""
from __future__ import annotations

from pydantic import BaseModel, Field


class ExperienceItem(BaseModel):
    title: str
    organization: str | None = None
    months: int | None = Field(default=None, ge=0)


class CvExtraction(BaseModel):
    education: list[str] = []
    experience: list[ExperienceItem] = []
    projects: list[str] = []
    skills: list[str] = []
