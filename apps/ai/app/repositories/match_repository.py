"""match_results (owned by the AI Service, ADR-05/ADR-06)."""
from __future__ import annotations

import uuid
from typing import Any

from .database import dumps_json, execute, fetchrow


async def upsert(cv_version_id: str, job_id: str, content_hash: str, *, status: str,
                 result: dict[str, Any] | None = None) -> str:
    """One row per (cv version, job, job content hash); returns its id."""
    r = result or {}
    await execute(
        """INSERT INTO match_results (id, cv_version_id, job_id, job_content_hash, okf_score, display_score, status,
                                      matched_skills, missing_skills, okf_factors, okf_version)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) AS new
           ON DUPLICATE KEY UPDATE
             okf_score = new.okf_score, display_score = new.display_score, status = new.status,
             matched_skills = new.matched_skills, missing_skills = new.missing_skills,
             okf_factors = new.okf_factors, okf_version = new.okf_version, computed_at = UTC_TIMESTAMP(3)""",
        str(uuid.uuid4()), cv_version_id, job_id, content_hash, r.get("okfScore"), r.get("displayScore"), status,
        dumps_json(r.get("matchedSkills")), dumps_json(r.get("missingSkills")), dumps_json(r.get("factors")),
        r.get("okfVersion"))
    row = await fetchrow(
        "SELECT id FROM match_results WHERE cv_version_id = %s AND job_id = %s AND job_content_hash = %s",
        cv_version_id, job_id, content_hash)
    return str(row["id"]) if row else ""
