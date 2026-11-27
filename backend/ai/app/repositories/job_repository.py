"""Job posting reads (owned by Core). Only through the read-contract views of migration 0018 (docs/adr/0003)."""
from __future__ import annotations

from typing import Any

from .database import fetch, fetchrow


async def published(job_id: str) -> dict[str, Any] | None:
    return await fetchrow(
        "SELECT id, title, field, sector, description, requirements, experience_months, content_hash "
        "FROM v_ai_open_jobs WHERE id = %s", job_id)


_NO_SUCH_TABLE = 1146


async def qualifications(job_id: str) -> list[dict[str, Any]] | None:
    """Structured degree / major / certification / licence requirements (migration 0030).
    None = the read contract is not there yet (Core not migrated): matching then reports that limitation instead of
    treating the job as having no such requirement."""
    try:
        return await fetch(
            "SELECT kind, name, requirement FROM v_ai_job_qualifications WHERE job_id = %s ORDER BY kind, name", job_id)
    except Exception as exc:
        if getattr(exc, "args", (None,))[0] == _NO_SUCH_TABLE:
            return None
        raise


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
    """Job skills with the skill's sector (NULL = cross-sector skill such as Teamwork), read through the 0018/0028
    read-contract views only."""
    return await fetch(
        "SELECT r.skill_name AS name, r.requirement, r.min_level, s.sector FROM v_ai_job_requirements r "
        "LEFT JOIN v_ai_skills s ON s.canonical_name = r.skill_name WHERE r.job_id = %s", job_id)
