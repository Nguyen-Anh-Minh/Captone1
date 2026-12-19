"""
MatchingService (Design §3.4, flow §2.7.4):
load normalized features (levels with their source, ontology) -> Redis cache -> OKF Adapter -> validate -> persist -> cache.
OKF is the only source of the score. If OKF fails, the result is FAILED; no fallback score.
"""
from __future__ import annotations

import hashlib
import json
import time
from datetime import datetime, timezone
from typing import Any
from rapidfuzz import fuzz

from ..adapters import cache
from ..adapters.okf.adapter import OkfAdapter, OkfUnavailable
from ..adapters.okf.contract import OkfOutput, OkfSkill
from ..core.pii import mask_pii, mask_sections
from ..repositories import cv_repository, job_repository, match_repository, ontology_repository
from ..repositories.ai_log_repository import log_ai
from .match_features import candidate_features
from .skill_normalizer import skill_dictionary


def split_skills(job_skills: list[dict[str, Any]], cv_skill_names: set[str]) -> tuple[list[str], list[str]]:
    """
    Matched / missing job skills by name, for display only (never changes the OKF score).
    Sử dụng rapidfuzz để so khớp mờ (VD: 'ReactJS' khớp với 'React').
    """
    matched = []
    missing = []
    for s in job_skills:
        job_skill_name = s["name"]
        # Nếu độ tương đồng >= 85% thì coi là khớp
        is_matched = any(fuzz.ratio(job_skill_name.lower(), cv_skill.lower()) >= 85 for cv_skill in cv_skill_names)
        if is_matched:
            matched.append(job_skill_name)
        else:
            missing.append(job_skill_name)
    return matched, missing


class MatchingService:
    def __init__(self, adapter: OkfAdapter | None = None):
        self.adapter = adapter or OkfAdapter()

    async def cv_context(self, cv_version_id: str) -> dict[str, Any]:
        """The CV side of a match, independent of the job: computed once and reused when one CV is scored against
        many jobs (/recommend, /talent). {"status": "PROCESSING"} when the CV is not parsed yet."""
        state = await cv_repository.parse_state(cv_version_id)
        if not state or state[0] != "PARSED":
            return {"status": "PROCESSING"}
        parsed = state[1]
        # S1: OKF reads the masked copy only. A CV parsed before the masked copy existed is masked here (private
        # sections dropped, owner's name masked); nothing raw is passed on.
        masked = parsed.get("masked")
        owner = None if masked is not None else await cv_repository.owner_name(cv_version_id)
        if masked is None:
            masked = mask_sections(parsed.get("sections") or {}, owner)
        fallback = "" if masked else mask_pii(parsed.get("raw_text", ""), owner)
        features = candidate_features(masked, fallback, parsed, await cv_repository.match_skills(cv_version_id),
                                      await skill_dictionary())
        # A new assessment changes a level, a re-parse changes the structure: each must miss the cache (ADR-06).
        levels = hashlib.sha1(json.dumps(sorted((s["name"], s["proficiency"], s["level_source"], s.get("sector"))
                                                for s in features["skills"]), default=str).encode()).hexdigest()[:8]
        return {"status": "READY", "features": features, "levels": levels, "parser": parsed.get("parser", "1")}

    def _model_key(self, cv: dict[str, Any], qualifications: Any, ontology_hash: str) -> str:
        """What else must miss the cache besides the job content (ADR-06): OKF version, ontology, the CV's levels and
        parse structure, whether qualifications are known. One place, used before and after building the input."""
        parse = f"p{cv['parser']}{'q' if qualifications is not None else ''}"
        return f"{self.adapter.version}|{ontology_hash}|{cv['levels']}|{parse}"

    async def prepare(self, cv_version_id: str, job_id: str, cv: dict[str, Any] | None = None) -> dict[str, Any]:
        """Everything OKF needs for one (CV version, job): {"status": ...} when it cannot run yet.
        `cv` = a cv_context() of the same CV version computed earlier in the same request (never across requests).
        Also used by the evaluation export (app/tools/export_okf_pairs.py) so eval and production see one input."""
        job = await job_repository.published(job_id)
        if not job:
            return {"status": "NO_RESULT", "reason": "job_not_available"}
        cv = cv or await self.cv_context(cv_version_id)
        if cv["status"] != "READY":
            return {"status": cv["status"]}
        features = cv["features"]
        job_skills = [dict(r) for r in await job_repository.skills(job_id)]
        qualifications = await job_repository.qualifications(job_id)
        relations, ontology_hash = await ontology_repository.relations()
        cv_skills = features["skills"]
        okf_input = self.adapter.build_input(
            features,
            {"skills": job_skills, "experience_months": job["experience_months"], "field": job["field"],
             "sector": job.get("sector") or "", "title": job.get("title") or "",
             "text": f"{job['description']}\n{job['requirements']}",
             "qualifications": [dict(q) for q in qualifications] if qualifications is not None else None},
            relations,
        )
        return {"status": "READY", "job": job, "input": okf_input, "cvSkills": cv_skills, "jobSkills": job_skills,
                "modelKey": self._model_key(cv, qualifications, ontology_hash)}

    async def cached(self, cv_version_id: str, job_id: str, cv: dict[str, Any]) -> dict[str, Any] | None:
        """The stored result for (CV version, job) WITHOUT building the OKF input (TC-PERF-API-001: a cache hit used to
        read the job's skills and build the whole input first). Same key as get(); None on a miss or if not ready."""
        if cv.get("status") != "READY":
            return None
        job = await job_repository.published(job_id)
        if not job:
            return None
        qualifications = await job_repository.qualifications(job_id)
        _, ontology_hash = await ontology_repository.relations()
        return await cache.get_match(
            cache.match_key(cv_version_id, job_id, job["content_hash"], self._model_key(cv, qualifications, ontology_hash)))

    async def get(self, cv_version_id: str, job_id: str, user_id: str | None = None,
                  cv: dict[str, Any] | None = None, quiet: bool = False) -> dict[str, Any]:
        """`quiet`: a bulk caller (/recommend) logs once per request instead of once per job."""
        started = time.perf_counter()
        if cv is not None and (hit := await self.cached(cv_version_id, job_id, cv)):
            if not quiet:
                await log_ai("MATCH", status="SUCCESS", latency_ms=_ms(started), user_id=user_id,
                             ref_id=cv_version_id, cache_hit=True)
            return hit
        prepared = await self.prepare(cv_version_id, job_id, cv)
        if prepared["status"] != "READY":
            return {k: v for k, v in prepared.items()}
        job = prepared["job"]
        key = cache.match_key(cv_version_id, job_id, job["content_hash"], prepared["modelKey"])

        if hit := await cache.get_match(key):
            if not quiet:
                await log_ai("MATCH", status="SUCCESS", latency_ms=_ms(started), user_id=user_id,
                             ref_id=cv_version_id, cache_hit=True)
            return hit

        try:
            out = await self.adapter.match(prepared["input"])
        except OkfUnavailable as e:
            await match_repository.upsert(cv_version_id, job_id, job["content_hash"], status="FAILED")
            await log_ai("MATCH", status="FAILED", latency_ms=_ms(started), user_id=user_id,
                         ref_id=cv_version_id, error_code=str(e)[:60])
            return {"status": "FAILED", "message": "Matching is temporarily not available"}

        if out.matched_skills is not None and out.missing_skills is not None:
            matched, missing, source = out.matched_skills, out.missing_skills, "okf"
        else:
            matched, missing = split_skills(prepared["jobSkills"], {s["name"].lower() for s in prepared["cvSkills"]})
            source = "derived"

        result = {
            "status": "SUCCESS",
            "okfScore": out.score,
            "displayScore": self.adapter.display_score(out),
            "matchedSkills": matched,
            "missingSkills": missing,
            "skillsSource": source,
            "factors": [f.model_dump() for f in out.factors or []],
            "confidence": out.confidence,
            "okfVersion": out.version,
            **explanation(out, cv_version_id, job_id, job["content_hash"]),
        }
        result["matchId"] = await match_repository.upsert(
            cv_version_id, job_id, job["content_hash"], status="SUCCESS", result=result)
        await cache.set_match(key, result)
        await log_ai("MATCH", status="SUCCESS", latency_ms=_ms(started), user_id=user_id,
                     ref_id=cv_version_id, provider_model=out.version)
        return result


MAX_SIMULATED_SKILLS = 10


async def simulate(service: "MatchingService", cv_version_id: str, job_id: str, add_skills: list[dict[str, Any]]) -> dict[str, Any]:
    """Career What-If (MASTER PROMPT §15): the SAME OKF input as the real match, plus hypothetical skills on a copy of
    the candidate. Nothing is written: no match_results row, no cache entry, no change to the CV or profile; the
    result is labelled hypothetical. A hypothetical skill is presence only (level_source CV, no level): it can never
    become an assessed / verified skill or a certificate."""
    if len(add_skills) > MAX_SIMULATED_SKILLS:
        return {"status": "INVALID", "message": f"At most {MAX_SIMULATED_SKILLS} skills per simulation"}
    prepared = await service.prepare(cv_version_id, job_id)
    if prepared["status"] != "READY":
        return {"status": prepared["status"]}
    before = await service.get(cv_version_id, job_id)
    if before.get("status") != "SUCCESS":
        return {"status": before.get("status", "FAILED")}
    sim = prepared["input"].model_copy(deep=True)
    have = {s.name.strip().lower() for s in sim.candidate.skills}
    added, already = [], []
    for s in add_skills:
        name = str(s.get("name") or "").strip()
        if not name:
            continue
        if name.lower() in have:
            already.append(name)
            continue
        have.add(name.lower())
        sim.candidate.skills.append(OkfSkill(name=name, proficiency=None, level_source="CV", sector=s.get("sector"), alias=False))
        added.append(name)
    try:
        out = await service.adapter.match(sim)
    except OkfUnavailable:
        return {"status": "FAILED", "message": "Matching is temporarily not available"}
    if out.matched_skills is not None and out.missing_skills is not None:
        matched, missing = out.matched_skills, out.missing_skills
    else:
        matched, missing = split_skills(prepared["jobSkills"], have)
    after = {"matchedSkills": matched, "missingSkills": missing,
             **explanation(out, cv_version_id, job_id, prepared["job"]["content_hash"])}
    keys = ("overallScore", "dataSufficiency", "eligibilityStatus", "eligibilityReasons", "matchedSkills", "missingSkills",
            "partialSkills", "unverifiedSkills", "criteria")
    return {
        "status": "SUCCESS", "hypothetical": True, "jobId": job_id, "addedSkills": added, "alreadyHad": already,
        "before": {k: before.get(k) for k in keys}, "after": {k: after.get(k) for k in keys},
        "newlyMatched": [m for m in matched if m not in (before.get("matchedSkills") or [])],
    }


def explanation(out: OkfOutput, cv_version_id: str, job_id: str, job_version: str) -> dict[str, Any]:
    """Unified match explanation (MASTER PROMPT §45), the same object for the student and for HR.
    Every number comes from OKF; nothing here computes or changes a score."""
    def pct(x: float | None) -> int | None:
        return None if x is None else max(0, min(100, round(x * 100)))
    return {
        "cvVersionId": cv_version_id, "jobId": job_id, "jobVersion": job_version, "algorithmVersion": out.version,
        "overallScore": pct(out.score),             # Professional Fit Score (provisional), used for ranking
        "scoreRange": [pct(out.score_low), pct(out.score_high)] if out.score_low is not None else None,
        "observedScore": pct(out.observed_score),   # over criteria with data only; never used for ranking
        "baseScore": pct(out.base_score),           # okf-2.2: before the bonus (None from an older OKF)
        "bonus": out.bonus,                         # okf-2.2: capped points for experience/projects/certificates
        "evidenceCoverage": out.evidence_coverage,
        "dataSufficiency": out.data_sufficiency,
        "eligibilityStatus": out.eligibility,
        "eligibilityReasons": out.eligibility_reasons or [],
        "criteria": out.criteria or [],
        "partialSkills": out.partial_skills or [],
        "unverifiedSkills": out.unverified_skills or [],
        "limitations": out.limitations or [],
        "method": out.method,
        "calculatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def _ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)
