"""Job posting reads (owned by Core; read-only here)."""
from __future__ import annotations

from typing import Any

from .database import fetch, fetchrow


async def published(job_id: str) -> dict[str, Any] | None:
    return await fetchrow(
        "SELECT id, field, description, requirements, experience_months, content_hash FROM job_postings "
        "WHERE id = %s AND status = 'PUBLISHED'", job_id)


async def skills(job_id: str) -> list[dict[str, Any]]:
    return await fetch(
        "SELECT s.canonical_name AS name, js.requirement, js.min_proficiency AS min_level "
        "FROM job_skills js JOIN skills s ON s.id = js.skill_id "
        "WHERE js.job_id = %s", job_id)
