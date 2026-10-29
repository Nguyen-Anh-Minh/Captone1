"""
MatchingService (Design §3.4, flow §2.7.4):
Redis cache -> load normalized features -> OKF Adapter -> validate -> persist -> cache.
OKF is the only source of the score. If OKF fails, the result is FAILED; no fallback score.
"""
from __future__ import annotations

import time
from typing import Any

from ..adapters import cache
from ..adapters.okf.adapter import OkfAdapter, OkfUnavailable
from ..core.pii import mask_pii
from ..repositories import cv_repository, job_repository, match_repository
from ..repositories.ai_log_repository import log_ai


def split_skills(job_skills: list[dict[str, Any]], cv_skill_names: set[str]) -> tuple[list[str], list[str]]:
    """Matched / missing job skills by name, for display only (never changes the OKF score)."""
    matched = [s["name"] for s in job_skills if s["name"].lower() in cv_skill_names]
    missing = [s["name"] for s in job_skills if s["name"].lower() not in cv_skill_names]
    return matched, missing


class MatchingService:
    def __init__(self, adapter: OkfAdapter | None = None):
        self.adapter = adapter or OkfAdapter()

    async def get(self, cv_version_id: str, job_id: str, user_id: str | None = None) -> dict[str, Any]:
        started = time.perf_counter()
        job = await job_repository.published(job_id)
        if not job:
            return {"status": "NO_RESULT", "reason": "job_not_available"}

        key = cache.match_key(cv_version_id, job_id, job["content_hash"])
        if cached := await cache.get_match(key):
            await log_ai("MATCH", status="SUCCESS", latency_ms=_ms(started), user_id=user_id,
                         ref_id=cv_version_id, cache_hit=True)
            return cached

        state = await cv_repository.parse_state(cv_version_id)
        if not state or state[0] != "PARSED":
            return {"status": "PROCESSING"}
        parsed = state[1]

        cv_skills = await cv_repository.match_skills(cv_version_id)
        job_skills = await job_repository.skills(job_id)
        okf_input = self.adapter.build_input(
            {"skills": [dict(r) for r in cv_skills], "experience_months": parsed.get("experience_months", 0),
             "education": parsed.get("education", []), "text": mask_pii(parsed.get("raw_text", ""))},
            {"skills": [dict(r) for r in job_skills], "experience_months": job["experience_months"],
             "field": job["field"], "text": f"{job['description']}\n{job['requirements']}"},
        )

        try:
            out = await self.adapter.match(okf_input)
        except OkfUnavailable as e:
            await match_repository.upsert(cv_version_id, job_id, job["content_hash"], status="FAILED")
            await log_ai("MATCH", status="FAILED", latency_ms=_ms(started), user_id=user_id,
                         ref_id=cv_version_id, error_code=str(e)[:60])
            return {"status": "FAILED", "message": "Matching is temporarily not available"}

        if out.matched_skills is not None and out.missing_skills is not None:
            matched, missing, source = out.matched_skills, out.missing_skills, "okf"
        else:
            matched, missing = split_skills(job_skills, {s["name"].lower() for s in cv_skills})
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
        result["matchId"] = await match_repository.upsert(
            cv_version_id, job_id, job["content_hash"], status="SUCCESS", result=result)
        await cache.set_match(key, result)
        await log_ai("MATCH", status="SUCCESS", latency_ms=_ms(started), user_id=user_id,
                     ref_id=cv_version_id, provider_model=out.version)
        return result


def _ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)
