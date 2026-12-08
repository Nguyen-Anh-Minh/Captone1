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


# Share of the recommendation pool kept for jobs posted on SCIP (s43). Dataset postings carry the import time as
# published_at, so "newest first" alone filled the whole pool with them and no SCIP job (the ones a candidate can apply
# to) was ever scored. The rest of the pool, and any share SCIP jobs leave unused, goes to dataset postings.
PLATFORM_SHARE = 0.6


async def open_job_ids(limit: int, sectors: list[str] | None = None) -> list[str]:
    """Open jobs that declare skills (a job without skills cannot be matched), newest first, in two parts: up to
    PLATFORM_SHARE of `limit` posted on SCIP, the rest real postings imported from public datasets.
    `sectors` (ADR-0008): only jobs of these sectors; None = every sector."""
    where = "EXISTS (SELECT 1 FROM v_ai_job_requirements r WHERE r.job_id = j.id)"
    args: list = []
    if sectors is not None:
        if not sectors:
            return []
        where += f" AND j.sector IN ({', '.join(['%s'] * len(sectors))})"
        args += sectors
    sql = f"SELECT j.id FROM v_ai_open_jobs j WHERE {where} AND j.origin {{}} ORDER BY j.published_at DESC LIMIT %s"
    platform = await fetch(sql.format("<> 'DATASET'"), *args, max(1, round(limit * PLATFORM_SHARE)))
    dataset = await fetch(sql.format("= 'DATASET'"), *args, limit - len(platform))
    return [r["id"] for r in platform] + [r["id"] for r in dataset]


async def skills(job_id: str) -> list[dict[str, Any]]:
    """Job skills with the skill's sector (NULL = cross-sector skill such as Teamwork), read through the 0018/0028
    read-contract views only."""
    return await fetch(
        "SELECT r.skill_name AS name, r.requirement, r.min_level, s.sector FROM v_ai_job_requirements r "
        "LEFT JOIN v_ai_skills s ON s.canonical_name = r.skill_name WHERE r.job_id = %s", job_id)
