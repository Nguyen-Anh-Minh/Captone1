"""CV data the AI Service owns (ADR-05): parse status/result of cv_versions and cv_skills."""
from __future__ import annotations

from typing import Any

from ..adapters import cache
from .database import dumps_json, execute, fetch, fetchrow, loads_json, transaction

# Skills taken into the match: confirmed by the student or extracted with enough confidence.
MIN_SKILL_CONFIDENCE = 0.6


async def claim_for_parsing(version_id: str) -> bool:
    """Atomically moves UPLOADED/FAILED -> PARSING; False when another worker owns it (idempotency)."""
    claimed = await execute(
        "UPDATE cv_versions SET parse_status = 'PARSING' WHERE id = %s AND parse_status IN ('UPLOADED','FAILED')",
        version_id)
    return claimed > 0


async def _delete_skills_if_any(cur, version_id: str) -> None:
    """Deletes the version's cv_skills only when it has some (R-M0-03). A DELETE that matches no row still takes a gap
    lock in InnoDB; two new versions next to each other in the index then both insert into that gap and deadlock
    (seen when several CVs finished parsing at once). The version is claimed (PARSING) by this worker, so no other
    writer adds rows between the check and the delete."""
    await cur.execute("SELECT 1 FROM cv_skills WHERE cv_version_id = %s LIMIT 1", (version_id,))
    if await cur.fetchone():
        await cur.execute("DELETE FROM cv_skills WHERE cv_version_id = %s", (version_id,))


async def save_parsed(version_id: str, parsed: dict[str, Any], skills: dict[int, str], ats: int) -> None:
    async with transaction() as cur:
        await _delete_skills_if_any(cur, version_id)
        if skills:
            await cur.executemany(
                "INSERT INTO cv_skills (cv_version_id, skill_id, evidence, confidence) VALUES (%s,%s,%s,%s)",
                [(version_id, skill_id, evidence[:300], 0.9) for skill_id, evidence in skills.items()])
        await cur.execute(
            """UPDATE cv_versions SET parse_status = 'PARSED', parse_error = NULL, parsed_data = %s,
                      ats_score = %s, parsed_at = UTC_TIMESTAMP(3) WHERE id = %s""",
            (dumps_json(parsed), ats, version_id))
    await cache.invalidate_highlights(version_id)


async def release(version_id: str) -> None:
    """Puts a version claimed for parsing back to UPLOADED, so the retry of a transient failure can claim it."""
    await execute("UPDATE cv_versions SET parse_status = 'UPLOADED' WHERE id = %s AND parse_status = 'PARSING'",
                  version_id)


async def mark_failed(version_id: str, error: str) -> None:
    """Never overwrites a version already PARSED (a later step failing must not undo a finished parse)."""
    await execute("UPDATE cv_versions SET parse_status = 'FAILED', parse_error = %s "
                  "WHERE id = %s AND parse_status <> 'PARSED'",
                  error[:500], version_id)


async def parse_state(version_id: str) -> tuple[str, dict[str, Any]] | None:
    """(parse_status, parsed_data) or None when the version does not exist."""
    row = await fetchrow("SELECT parse_status, parsed_data FROM cv_versions WHERE id = %s", version_id)
    return (row["parse_status"], loads_json(row["parsed_data"]) or {}) if row else None


async def save_highlights(version_id: str, highlights: dict[str, Any]) -> None:
    """Caches AI highlights inside parsed_data of that version (AI-owned column, ADR-05)."""
    await execute(
        "UPDATE cv_versions SET parsed_data = JSON_SET(parsed_data, '$.highlights', CAST(%s AS JSON), "
        "'$.highlightsStatus', 'READY') WHERE id = %s AND parse_status = 'PARSED'",
        dumps_json(highlights), version_id)
    await cache.invalidate_highlights(version_id)


async def set_highlights_status(version_id: str, status: str) -> None:
    """PENDING (queued), FAILED (gave up) or SKIPPED (no LLM / CV content not allowed)."""
    await execute(
        "UPDATE cv_versions SET parsed_data = JSON_SET(parsed_data, '$.highlightsStatus', %s) "
        "WHERE id = %s AND parse_status = 'PARSED'",
        status, version_id)
    await cache.invalidate_highlights(version_id)


async def owner_name(version_id: str) -> str | None:
    """The CV owner's name, read only to mask it (CV_PIPELINE_PLAN D6); it is never sent or stored elsewhere."""
    row = await fetchrow(
        "SELECT full_name FROM v_ai_cv_owner WHERE cv_version_id = %s", version_id)
    return row["full_name"] if row else None


async def reusable_parse(version_id: str) -> str | None:
    """Another parsed version of the SAME student with the same file checksum (re-upload of an identical file).
    Never matched across students."""
    row = await fetchrow(
        """SELECT o.id FROM cv_versions v
             JOIN v_ai_cv_owner me ON me.cv_version_id = v.id
             JOIN v_ai_cv_owner other ON other.student_id = me.student_id
             JOIN cv_versions o ON o.id = other.cv_version_id
            WHERE v.id = %s AND o.id <> v.id AND o.checksum = v.checksum
              AND o.parse_status = 'PARSED' AND o.purged_at IS NULL AND o.parsed_data IS NOT NULL
            ORDER BY o.parsed_at DESC LIMIT 1""", version_id)
    return row["id"] if row else None


async def copy_parsed(target_id: str, source_id: str) -> None:
    """Re-uses the parse result (sections, masked copy, highlights, skills) of an identical earlier upload."""
    async with transaction() as cur:
        await _delete_skills_if_any(cur, target_id)
        await cur.execute(
            """INSERT INTO cv_skills (cv_version_id, skill_id, evidence, confidence)
               SELECT %s, skill_id, evidence, confidence FROM cv_skills WHERE cv_version_id = %s""",
            (target_id, source_id))
        await cur.execute(
            """UPDATE cv_versions t JOIN cv_versions s ON s.id = %s
                  SET t.parse_status = 'PARSED', t.parse_error = NULL, t.parsed_data = s.parsed_data,
                      t.ats_score = s.ats_score, t.parsed_at = UTC_TIMESTAMP(3)
                WHERE t.id = %s""",
            (source_id, target_id))


async def clear_parsed(version_id: str) -> None:
    """Retention (S6): Core deleted the file of an expired CV; drop the text extracted from it too."""
    async with transaction() as cur:
        await cur.execute("DELETE FROM cv_skills WHERE cv_version_id = %s", (version_id,))
        await cur.execute("UPDATE cv_versions SET parsed_data = NULL WHERE id = %s", (version_id,))


async def extracted_skills(version_id: str) -> list[dict[str, Any]]:
    """Return normalized CV skills and whether each is already in the student's profile."""
    return await fetch(
        """SELECT s.id, s.canonical_name AS name, cs.confidence, cs.evidence, d.level AS proficiency
             FROM cv_skills cs
             JOIN v_ai_skills s ON s.id = cs.skill_id
             JOIN v_ai_cv_owner o ON o.cv_version_id = cs.cv_version_id
             LEFT JOIN v_ai_declared_levels d ON d.student_id = o.student_id AND d.skill_id = cs.skill_id
            WHERE cs.cv_version_id = %s
            ORDER BY s.canonical_name""",
        version_id,
    )


async def match_skills(version_id: str) -> list[dict[str, Any]]:
    """CV skills with the best known level for OKF: the latest graded assessment taken since the student's
    current CV was created (ASSESSED), else the student's own level (DECLARED), else none (CV)."""
    rows = await fetch(
        """SELECT s.canonical_name AS name, s.sector, cs.evidence, d.level AS declared,
                  (SELECT CONCAT(a.level, ':', IF(a.unreviewed, 'U', 'R'))
                     FROM v_ai_assessed_levels a
                    WHERE a.student_id = o.student_id AND a.skill_id = cs.skill_id AND a.graded_at >= o.cv_created_at
                    ORDER BY a.graded_at DESC LIMIT 1) AS assessed
             FROM cv_skills cs
             JOIN v_ai_skills s ON s.id = cs.skill_id
             JOIN v_ai_cv_owner o ON o.cv_version_id = cs.cv_version_id
             LEFT JOIN v_ai_declared_levels d ON d.student_id = o.student_id AND d.skill_id = cs.skill_id
            WHERE cs.cv_version_id = %s AND (cs.confirmed_by_user OR COALESCE(cs.confidence, 1) >= %s)""",
        version_id, MIN_SKILL_CONFIDENCE)
    # `evidence` (the CV line the skill was found in) is only used by MatchingService to tell an alias match and is
    # dropped there; it never reaches OKF, the cache or a response.
    return [{**with_level(r), "sector": r.get("sector"), "evidence": r.get("evidence")} for r in rows]


def with_level(row: dict[str, Any]) -> dict[str, Any]:
    """Assessed level 0 is a real result (below level 1); only a missing value means "unknown".
    `assessed` is "<level>:<R|U>": R = curated or reviewed bank (verified), U = AI bank nobody reviewed yet."""
    if row.get("assessed") is not None:
        level, _, reviewed = str(row["assessed"]).partition(":")
        source = "ASSESSED" if reviewed != "U" else "ASSESSED_UNREVIEWED"
        return {"name": row["name"], "proficiency": int(level), "level_source": source}
    if row.get("declared"):
        return {"name": row["name"], "proficiency": int(row["declared"]), "level_source": "DECLARED"}
    return {"name": row["name"], "proficiency": None, "level_source": "CV"}
