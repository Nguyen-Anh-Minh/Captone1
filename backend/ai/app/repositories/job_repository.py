"""Job posting reads (owned by Core). Only through the read-contract views of migration 0018 (docs/adr/0003)."""
from __future__ import annotations

from typing import Any

from .database import fetch, fetchrow


async def published(job_id: str) -> dict[str, Any] | None:
    return await fetchrow(
        "SELECT id, field, description, requirements, experience_months, content_hash FROM v_ai_open_jobs "
        "WHERE id = %s", job_id)


async def open_job_ids(limit: int, sectors: list[str] | None = None) -> list[str]:
    """Open jobs that declare skills (a job without skills cannot be matched), newest first.
    `sectors` (ADR-0008): only jobs of these sectors; None = every sector."""
    where = "EXISTS (SELECT 1 FROM v_ai_job_requirements r WHERE r.job_id = j.id)"
    args: list = []
    if sectors is not None:
        if not sectors:
            return []
        where += f" AND j.sector IN ({', '.join(['%s'] * len(sectors))})"
        args += sectors
    rows = await fetch(f"SELECT j.id FROM v_ai_open_jobs j WHERE {where} ORDER BY j.published_at DESC LIMIT %s", *args, limit)
    return [r["id"] for r in rows]


async def skills(job_id: str) -> list[dict[str, Any]]:
    return await fetch(
        "SELECT skill_name AS name, requirement, min_level FROM v_ai_job_requirements WHERE job_id = %s", job_id)
