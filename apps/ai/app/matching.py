"""
MatchingService (Design §3.4, flow §2.7.4):
Redis cache -> load normalized features -> OKF Adapter -> validate -> persist -> cache.
OKF is the only source of the score. If OKF fails, the result is FAILED; no fallback score.
"""
from __future__ import annotations

import json
import time
import uuid
from typing import Any

import redis.asyncio as aioredis

from .config import settings
from .db import dumps_json, execute, fetch, fetchrow, loads_json, log_ai
from .okf.adapter import OkfAdapter, OkfUnavailable
from .pii import mask_pii

_redis = aioredis.from_url(settings.redis_url, decode_responses=True)


def cache_key(cv_version_id: str, job_id: str, content_hash: str) -> str:
    return f"match:{cv_version_id}:{job_id}:{content_hash}"


class MatchingService:
    def __init__(self, adapter: OkfAdapter | None = None):
        self.adapter = adapter or OkfAdapter()

    async def get(self, cv_version_id: str, job_id: str, user_id: str | None = None) -> dict[str, Any]:
        started = time.perf_counter()
        job = await fetchrow(
            "SELECT id, field, description, requirements, experience_months, content_hash FROM job_postings "
            "WHERE id = %s AND status = 'PUBLISHED'", job_id)
        if not job:
            return {"status": "NO_RESULT", "reason": "job_not_available"}

        key = cache_key(cv_version_id, job_id, job["content_hash"])
        if cached := await _redis.get(key):
            await log_ai("MATCH", status="SUCCESS", latency_ms=self._ms(started), user_id=user_id,
                         ref_id=cv_version_id, cache_hit=True)
            return json.loads(cached)

        cv = await fetchrow("SELECT parse_status, parsed_data FROM cv_versions WHERE id = %s", cv_version_id)
        if not cv or cv["parse_status"] != "PARSED":
            return {"status": "PROCESSING"}

        cv_skills = await fetch(
            """SELECT s.canonical_name AS name, ss.proficiency
                 FROM cv_skills cs
                 JOIN skills s ON s.id = cs.skill_id
                 JOIN cv_versions v ON v.id = cs.cv_version_id
                 JOIN cvs c ON c.id = v.cv_id
                 LEFT JOIN student_skills ss ON ss.student_id = c.student_id AND ss.skill_id = cs.skill_id
                WHERE cs.cv_version_id = %s AND (cs.confirmed_by_user OR COALESCE(cs.confidence, 1) >= 0.6)""",
            cv_version_id)
        job_skills = await fetch(
            "SELECT s.canonical_name AS name, js.requirement FROM job_skills js JOIN skills s ON s.id = js.skill_id "
            "WHERE js.job_id = %s", job_id)
        parsed = loads_json(cv["parsed_data"]) or {}

        okf_input = self.adapter.build_input(
            {"skills": [dict(r) for r in cv_skills], "experience_months": parsed.get("experience_months", 0),
             "education": parsed.get("education", []), "text": mask_pii(parsed.get("raw_text", ""))},
            {"skills": [dict(r) for r in job_skills], "experience_months": job["experience_months"],
             "field": job["field"], "text": f"{job['description']}\n{job['requirements']}"},
        )

        try:
            out = await self.adapter.match(okf_input)
        except OkfUnavailable as e:
            await self._save(cv_version_id, job_id, job["content_hash"], status="FAILED")
            await log_ai("MATCH", status="FAILED", latency_ms=self._ms(started), user_id=user_id,
                         ref_id=cv_version_id, error_code=str(e)[:60])
            return {"status": "FAILED", "message": "Matching is temporarily not available"}

        cv_names = {s["name"].lower() for s in cv_skills}
        if out.matched_skills is not None and out.missing_skills is not None:
            matched, missing, source = out.matched_skills, out.missing_skills, "okf"
        else:  # displayed only; does not change the OKF score
            matched = [s["name"] for s in job_skills if s["name"].lower() in cv_names]
            missing = [s["name"] for s in job_skills if s["name"].lower() not in cv_names]
            source = "derived"

        result = {
            "status": "SUCCESS",
            "okfScore": out.score,
            "displayScore": self.adapter.display_score(out),
            "matchedSkills": matched,
            "missingSkills": missing,
            "skillsSource": source,
            "factors": [f.model_dump() for f in out.factors or []],
            "okfVersion": out.version,
        }
        result["matchId"] = await self._save(cv_version_id, job_id, job["content_hash"], status="SUCCESS", result=result)
        await _redis.set(key, json.dumps(result), ex=settings.match_cache_ttl)
        await log_ai("MATCH", status="SUCCESS", latency_ms=self._ms(started), user_id=user_id,
                     ref_id=cv_version_id, provider_model=out.version)
        return result

    @staticmethod
    async def _save(cv_version_id, job_id, content_hash, *, status, result=None) -> str:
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

    @staticmethod
    async def invalidate_cv(cv_version_id: str) -> None:
        async for k in _redis.scan_iter(f"match:{cv_version_id}:*"):
            await _redis.delete(k)

    @staticmethod
    async def invalidate_job(job_id: str) -> None:
        async for k in _redis.scan_iter(f"match:*:{job_id}:*"):
            await _redis.delete(k)

    @staticmethod
    def _ms(started: float) -> int:
        return int((time.perf_counter() - started) * 1000)
