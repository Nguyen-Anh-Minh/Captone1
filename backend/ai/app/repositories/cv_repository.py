"""CV data the AI Service owns (ADR-05): parse status/result of cv_versions and cv_skills."""
from __future__ import annotations

from typing import Any

from .database import dumps_json, execute, fetch, fetchrow, loads_json, transaction

# Skills taken into the match: confirmed by the student or extracted with enough confidence.
MIN_SKILL_CONFIDENCE = 0.6


async def claim_for_parsing(version_id: str) -> bool:
    """Atomically moves UPLOADED/FAILED -> PARSING; False when another worker owns it (idempotency)."""
    claimed = await execute(
        "UPDATE cv_versions SET parse_status = 'PARSING' WHERE id = %s AND parse_status IN ('UPLOADED','FAILED')",
        version_id)
    return claimed > 0


async def save_parsed(version_id: str, parsed: dict[str, Any], skills: dict[int, str], ats: int) -> None:
    async with transaction() as cur:
        await cur.execute("DELETE FROM cv_skills WHERE cv_version_id = %s", (version_id,))
        if skills:
            await cur.executemany(
                "INSERT INTO cv_skills (cv_version_id, skill_id, evidence, confidence) VALUES (%s,%s,%s,%s)",
                [(version_id, skill_id, evidence[:300], 0.9) for skill_id, evidence in skills.items()])
        await cur.execute(
            """UPDATE cv_versions SET parse_status = 'PARSED', parse_error = NULL, parsed_data = %s,
                      ats_score = %s, parsed_at = UTC_TIMESTAMP(3) WHERE id = %s""",
            (dumps_json(parsed), ats, version_id))


async def mark_failed(version_id: str, error: str) -> None:
    await execute("UPDATE cv_versions SET parse_status = 'FAILED', parse_error = %s WHERE id = %s",
                  error[:500], version_id)


async def parse_state(version_id: str) -> tuple[str, dict[str, Any]] | None:
    """(parse_status, parsed_data) or None when the version does not exist."""
    row = await fetchrow("SELECT parse_status, parsed_data FROM cv_versions WHERE id = %s", version_id)
    return (row["parse_status"], loads_json(row["parsed_data"]) or {}) if row else None


async def save_highlights(version_id: str, highlights: dict[str, Any]) -> None:
    """Caches AI highlights inside parsed_data of that version (AI-owned column, ADR-05)."""
    await execute(
        "UPDATE cv_versions SET parsed_data = JSON_SET(parsed_data, '$.highlights', CAST(%s AS JSON)) "
        "WHERE id = %s AND parse_status = 'PARSED'",
        dumps_json(highlights), version_id)


async def extracted_skills(version_id: str) -> list[dict[str, Any]]:
    """Return normalized CV skills and whether each is already in the student's profile."""
    return await fetch(
        """SELECT s.id, s.canonical_name AS name, cs.confidence, cs.evidence, ss.proficiency
             FROM cv_skills cs
             JOIN skills s ON s.id = cs.skill_id
             JOIN cv_versions v ON v.id = cs.cv_version_id
             JOIN cvs c ON c.id = v.cv_id
             LEFT JOIN student_skills ss ON ss.student_id = c.student_id AND ss.skill_id = cs.skill_id
            WHERE cs.cv_version_id = %s
            ORDER BY s.canonical_name""",
        version_id,
    )


async def match_skills(version_id: str) -> list[dict[str, Any]]:
    """CV skills with the student's self-declared proficiency, if any."""
    return await fetch(
        """SELECT s.canonical_name AS name, ss.proficiency
             FROM cv_skills cs
             JOIN skills s ON s.id = cs.skill_id
             JOIN cv_versions v ON v.id = cs.cv_version_id
             JOIN cvs c ON c.id = v.cv_id
             LEFT JOIN student_skills ss ON ss.student_id = c.student_id AND ss.skill_id = cs.skill_id
            WHERE cs.cv_version_id = %s AND (cs.confirmed_by_user OR COALESCE(cs.confidence, 1) >= %s)""",
        version_id, MIN_SKILL_CONFIDENCE)
