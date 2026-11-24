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


async def set_highlights_status(version_id: str, status: str) -> None:
    """PENDING (queued), FAILED (gave up) or SKIPPED (no LLM / CV content not allowed)."""
    await execute(
        "UPDATE cv_versions SET parsed_data = JSON_SET(parsed_data, '$.highlightsStatus', %s) "
        "WHERE id = %s AND parse_status = 'PARSED'",
        status, version_id)


async def owner_name(version_id: str) -> str | None:
    """The CV owner's name, read only to mask it (CV_PIPELINE_PLAN D6); it is never sent or stored elsewhere."""
    row = await fetchrow(
        """SELECT u.full_name FROM cv_versions v JOIN cvs c ON c.id = v.cv_id JOIN users u ON u.id = c.student_id
            WHERE v.id = %s""", version_id)
    return row["full_name"] if row else None


async def reusable_parse(version_id: str) -> str | None:
    """Another parsed version of the SAME student with the same file checksum (re-upload of an identical file).
    Never matched across students."""
    row = await fetchrow(
        """SELECT o.id FROM cv_versions v
             JOIN cvs c ON c.id = v.cv_id
             JOIN cvs oc ON oc.student_id = c.student_id
             JOIN cv_versions o ON o.cv_id = oc.id
            WHERE v.id = %s AND o.id <> v.id AND o.checksum = v.checksum
              AND o.parse_status = 'PARSED' AND o.purged_at IS NULL AND o.parsed_data IS NOT NULL
            ORDER BY o.parsed_at DESC LIMIT 1""", version_id)
    return row["id"] if row else None


async def copy_parsed(target_id: str, source_id: str) -> None:
    """Re-uses the parse result (sections, masked copy, highlights, skills) of an identical earlier upload."""
    async with transaction() as cur:
        await cur.execute("DELETE FROM cv_skills WHERE cv_version_id = %s", (target_id,))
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
    """CV skills with the best known level for OKF: the latest graded assessment taken since the student's
    current CV was created (ASSESSED), else the student's own level (DECLARED), else none (CV)."""
    rows = await fetch(
        """SELECT s.canonical_name AS name, ss.proficiency AS declared,
                  (SELECT CONCAT(a.assessed_level, ':',
                                 IF(r.origin = 'AI_GENERATED' AND r.reviewed_at IS NULL, 'U', 'R'))
                     FROM skill_assessment_attempts a JOIN skill_rubrics r ON r.id = a.rubric_id
                    WHERE a.student_id = c.student_id AND a.skill_id = cs.skill_id AND a.status = 'GRADED'
                      AND a.result = 'ASSESSED' AND a.graded_at >= c.created_at
                    ORDER BY a.graded_at DESC LIMIT 1) AS assessed
             FROM cv_skills cs
             JOIN skills s ON s.id = cs.skill_id
             JOIN cv_versions v ON v.id = cs.cv_version_id
             JOIN cvs c ON c.id = v.cv_id
             LEFT JOIN student_skills ss ON ss.student_id = c.student_id AND ss.skill_id = cs.skill_id
            WHERE cs.cv_version_id = %s AND (cs.confirmed_by_user OR COALESCE(cs.confidence, 1) >= %s)""",
        version_id, MIN_SKILL_CONFIDENCE)
    return [with_level(r) for r in rows]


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
