"""Repository SQL against a real, migrated MySQL 8 (CI job `migrations`).

Skipped unless DATABASE_URL is set. Each test seeds its own student/CV/job rows with fresh
UUIDs and deletes them afterwards, so tests are independent and can run on a shared DB.
"""
from __future__ import annotations

import asyncio
import os
import uuid
from typing import Any, Awaitable, Callable

import pytest

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="needs DATABASE_URL (migrated MySQL)"),
]


def run(test: Callable[[dict[str, Any]], Awaitable[None]]) -> None:
    """One event loop per test: a fresh aiomysql pool, seeded rows, cleanup, pool closed."""
    from app.repositories import database

    async def main() -> None:
        database._pool = None
        ids = await _seed()
        try:
            await test(ids)
        finally:
            await _cleanup(ids)
            pool = await database.pool()
            pool.close()
            await pool.wait_closed()
            database._pool = None

    asyncio.run(main())


async def _seed() -> dict[str, Any]:
    from app.repositories.database import execute, fetchrow

    ids = {k: str(uuid.uuid4()) for k in ("student", "employer", "cv", "version", "company", "job")}
    python = await fetchrow("SELECT id FROM skills WHERE canonical_name = 'Python'")
    ids["python"] = python["id"]
    tag = ids["student"][:8]
    await execute("INSERT INTO users (id, email, role_id, full_name, status) VALUES (%s,%s,1,'Student','ACTIVE')",
                  ids["student"], f"s-{tag}@test.local")
    await execute("INSERT INTO users (id, email, role_id, full_name, status) VALUES (%s,%s,2,'Employer','ACTIVE')",
                  ids["employer"], f"e-{tag}@test.local")
    await execute("INSERT INTO student_profiles (user_id) VALUES (%s)", ids["student"])
    await execute("INSERT INTO cvs (id, student_id, name) VALUES (%s,%s,'CV')", ids["cv"], ids["student"])
    await execute(
        """INSERT INTO cv_versions (id, cv_id, version_no, storage_key, mime_type, file_size, checksum)
           VALUES (%s,%s,1,'cv/x','application/pdf',10,%s)""", ids["version"], ids["cv"], "0" * 64)
    # 0043: v_ai_open_jobs only lists jobs of a VERIFIED, not suspended company (the column defaults to PENDING).
    await execute("INSERT INTO companies (id, owner_user_id, name, verification_status) VALUES (%s,%s,'Co','VERIFIED')",
                  ids["company"], ids["employer"])
    await execute(
        """INSERT INTO job_postings (id, company_id, title, job_type, field, location, description, requirements,
                                     status, content_hash)
           VALUES (%s,%s,'Intern','INTERNSHIP','IT','Da Nang','D','R','PUBLISHED',%s)""",
        ids["job"], ids["company"], "h" * 64)
    await execute("INSERT INTO job_skills (job_id, skill_id, requirement) VALUES (%s,%s,'REQUIRED')",
                  ids["job"], ids["python"])
    return ids


async def _cleanup(ids: dict[str, Any]) -> None:
    from app.repositories.database import execute

    await execute("DELETE FROM ai_activity_logs WHERE ref_id = %s", ids["version"])
    # Cascades: users -> student_profiles -> cvs -> cv_versions -> cv_skills / match_results;
    # users -> companies -> job_postings -> job_skills.
    await execute("DELETE FROM users WHERE id IN (%s, %s)", ids["student"], ids["employer"])


def test_claim_for_parsing_is_idempotent():
    from app.repositories import cv_repository

    async def test(ids):
        assert await cv_repository.claim_for_parsing(ids["version"]) is True
        assert await cv_repository.claim_for_parsing(ids["version"]) is False  # already PARSING
        await cv_repository.mark_failed(ids["version"], "x" * 600)  # truncated to the column size
        assert await cv_repository.claim_for_parsing(ids["version"]) is True  # FAILED can be retried

    run(test)


def test_save_parsed_then_read_state_and_match_skills():
    from app.repositories import cv_repository
    from app.repositories.database import fetchrow

    async def test(ids):
        parsed = {"sections": {"skills": "Python"}, "experience_months": 6}
        await cv_repository.claim_for_parsing(ids["version"])
        await cv_repository.save_parsed(ids["version"], parsed, {ids["python"]: "Python"}, 70)
        await cv_repository.save_parsed(ids["version"], parsed, {ids["python"]: "Python"}, 70)  # re-run replaces skills
        assert await cv_repository.parse_state(ids["version"]) == ("PARSED", parsed)
        # okf-2 contract: also the skill's sector (domain criterion) and the CV line it was found in, which
        # MatchingService only uses to tell an alias match and then drops (app/services/match_features.py).
        python = await fetchrow("SELECT sector FROM skills WHERE canonical_name = 'Python'")
        assert await cv_repository.match_skills(ids["version"]) == [
            {"name": "Python", "proficiency": None, "level_source": "CV", "sector": python["sector"], "evidence": "Python"}]
        assert await cv_repository.parse_state(str(uuid.uuid4())) is None

    run(test)


def test_job_reads_only_published():
    from app.repositories import job_repository
    from app.repositories.database import execute, fetchrow

    async def test(ids):
        job = await job_repository.published(ids["job"])
        assert job["content_hash"] == "h" * 64
        # v_ai_job_requirements (0018) also returns min_level (job_skills.min_proficiency, read by OKF); the
        # fixture sets none, so it is NULL. okf-2 also returns the skill's sector (v_ai_skills, domain criterion).
        python = await fetchrow("SELECT sector FROM skills WHERE canonical_name = 'Python'")
        assert await job_repository.skills(ids["job"]) == [
            {"name": "Python", "requirement": "REQUIRED", "min_level": None, "sector": python["sector"]}]
        assert await job_repository.qualifications(ids["job"]) == []          # 0030 view exists, none declared
        await execute("INSERT INTO job_qualifications (job_id, kind, name, requirement) VALUES (%s,'LICENSE','CCHN','REQUIRED')",
                      ids["job"])
        assert await job_repository.qualifications(ids["job"]) == [{"kind": "LICENSE", "name": "CCHN", "requirement": "REQUIRED"}]
        await execute("UPDATE companies SET suspended_at = UTC_TIMESTAMP(3) WHERE id = %s", ids["company"])
        assert await job_repository.published(ids["job"]) is None              # 0043: suspended company hidden
        await execute("UPDATE companies SET suspended_at = NULL, verification_status = 'PENDING' WHERE id = %s", ids["company"])
        assert await job_repository.published(ids["job"]) is None              # 0043: unverified company hidden
        await execute("UPDATE companies SET verification_status = 'VERIFIED' WHERE id = %s", ids["company"])
        assert await job_repository.published(ids["job"]) is not None
        await execute("UPDATE job_postings SET status = 'CLOSED' WHERE id = %s", ids["job"])
        assert await job_repository.published(ids["job"]) is None

    run(test)


def test_match_upsert_keeps_one_row_per_key():
    from app.repositories import match_repository
    from app.repositories.database import fetch

    async def test(ids):
        args = (ids["version"], ids["job"], "h" * 64)
        first = await match_repository.upsert(*args, status="FAILED")
        second = await match_repository.upsert(*args, status="SUCCESS", result={
            "okfScore": 0.8, "displayScore": 80, "matchedSkills": ["Python"], "missingSkills": [],
            "factors": [], "okfVersion": "stub"})
        assert first == second
        rows = await fetch("SELECT status, display_score, matched_skills FROM match_results WHERE cv_version_id = %s",
                           ids["version"])
        assert len(rows) == 1
        assert rows[0]["status"] == "SUCCESS" and rows[0]["display_score"] == 80
        assert "Python" in rows[0]["matched_skills"]

    run(test)


def test_log_ai_writes_a_row():
    from app.repositories.ai_log_repository import log_ai
    from app.repositories.database import fetchrow

    async def test(ids):
        await log_ai("CV_PARSE", status="SUCCESS", latency_ms=12, ref_id=ids["version"], cache_hit=True)
        row = await fetchrow("SELECT status, cache_hit, latency_ms FROM ai_activity_logs WHERE ref_id = %s", ids["version"])
        assert row == {"status": "SUCCESS", "cache_hit": 1, "latency_ms": 12}

    run(test)
