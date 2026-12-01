"""Structured CV highlights shown on the profile (projects, achievements, GPA, certificates, experience).
Only what the CV says: nothing is inferred or invented; `source` says how it was extracted."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class HighlightsRequest(BaseModel):
    # Used only to mask the owner's name before an external model sees the text.
    fullName: str | None = Field(default=None, max_length=160)


class Education(BaseModel):
    school: str = Field(max_length=200)
    degree: str | None = Field(default=None, max_length=200)
    period: str | None = Field(default=None, max_length=60)
    gpa: str | None = Field(default=None, max_length=40)


class Experience(BaseModel):
    role: str = Field(max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    period: str | None = Field(default=None, max_length=60)
    highlights: list[str] = Field(default_factory=list, max_length=8)


class Project(BaseModel):
    name: str = Field(max_length=200)
    role: str | None = Field(default=None, max_length=120)
    period: str | None = Field(default=None, max_length=60)
    technologies: list[str] = Field(default_factory=list, max_length=15)
    description: str | None = Field(default=None, max_length=800)


class Certification(BaseModel):
    name: str = Field(max_length=200)
    issuer: str | None = Field(default=None, max_length=120)
    year: str | None = Field(default=None, max_length=20)


class CvHighlightsData(BaseModel):
    summary: str | None = Field(default=None, max_length=800)
    gpa: str | None = Field(default=None, max_length=40)
    education: list[Education] = Field(default_factory=list, max_length=6)
    experience: list[Experience] = Field(default_factory=list, max_length=10)
    projects: list[Project] = Field(default_factory=list, max_length=10)
    achievements: list[str] = Field(default_factory=list, max_length=12)
    certifications: list[Certification] = Field(default_factory=list, max_length=12)
    activities: list[str] = Field(default_factory=list, max_length=10)
    languages: list[str] = Field(default_factory=list, max_length=8)
    research: list[str] = Field(default_factory=list, max_length=8)
    volunteer: list[str] = Field(default_factory=list, max_length=8)


class CvHighlights(CvHighlightsData):
    source: Literal["AI", "RULES"]
