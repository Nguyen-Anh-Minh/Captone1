"""Employer-side AI (docs/VERIFIED_HIRING_PLAN.md §5): talent ranking with OKF, job-description analysis."""
from __future__ import annotations

import asyncio
import logging
import time

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ...adapters.llm_gateway import JD_ANALYSIS, build_gateway
from ...schemas.jd_analysis import JdAnalysis, JdAnalysisRequest
from ...repositories import cv_repository, job_repository, ontology_repository, taxonomy_repository
from ...repositories.ai_log_repository import log_ai
from ...services import adjacent, jd_rule_based
from ...services.matching import MatchingService
from ...services.skill_normalizer import skill_dictionary
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("employer")
matching = MatchingService()

MAX_CANDIDATES = 300


class TalentCandidate(BaseModel):
    ref: str = Field(min_length=1, max_length=64)
    cvVersionId: str = Field(min_length=1, max_length=36)


class TalentRequest(BaseModel):
    jobId: str = Field(min_length=1, max_length=36)
    candidates: list[TalentCandidate] = Field(max_length=MAX_CANDIDATES)


@router.post("/talent")
async def talent(req: TalentRequest):
    """OKF score of each candidate's current CV for one job, best first. Results are cached and persisted per
    (CV version, job) exactly like a student's own match, so ranking and the student's view never disagree."""
    ranked = []
    for c in req.candidates:
        try:
            res = await matching.get(c.cvVersionId, req.jobId)
        except Exception as exc:  # one broken CV must not hide everyone else
            log.warning("talent: one candidate skipped (%s)", type(exc).__name__)
            continue
        if res.get("status") != "SUCCESS":
            continue
        ranked.append({"ref": c.ref, **_summary(res), "factors": res.get("factors", []),
                       "criteria": res.get("criteria", []), "limitations": res.get("limitations", [])})
    # Candidates whose CV gives too little evidence are listed apart and never ranked by score (nor dropped):
    # a reading gap must not push a candidate down a list or out of it.
    unranked = sorted((r for r in ranked if r["dataSufficiency"] == "INSUFFICIENT"), key=lambda r: r["ref"])
    ranked = [r for r in ranked if r["dataSufficiency"] != "INSUFFICIENT"]
    ranked.sort(key=lambda r: (-(r["okfScore"] or 0), -(r["evidenceCoverage"] or 0), r["ref"]))
    return {"jobId": req.jobId, "results": ranked, "insufficientData": unranked}


class KeywordSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=120)
    candidates: list[TalentCandidate] = Field(max_length=MAX_CANDIDATES)


@router.post("/talent/search")
async def talent_keyword_search(req: KeywordSearchRequest):
    """HR keyword search across industries (MASTER PROMPT ADDENDUM §10): candidates grouped DIRECT / RELATED /
    TRANSFERABLE / INSUFFICIENT through the career taxonomy and ontology. A group is not a verdict on any job."""
    idx = await taxonomy_repository.index()
    exp = idx.expand(req.query)
    groups: dict[str, list[dict]] = {g: [] for g in ("DIRECT", "RELATED", "TRANSFERABLE", "INSUFFICIENT")}
    recognised = bool(exp["skills"] or exp["nodes"])
    for c in req.candidates if recognised else []:
        try:
            status, skill_ids = await taxonomy_repository.candidate_skills(c.cvVersionId)
        except Exception as exc:  # one broken CV must not hide everyone else
            log.warning("talent search: one candidate skipped (%s)", type(exc).__name__)
            continue
        hit = idx.classify(exp, skill_ids if status == "PARSED" else None)
        if hit:
            group, detail = hit
            groups[group].append({"ref": c.ref, **detail})
    for g in ("DIRECT", "RELATED", "TRANSFERABLE"):
        groups[g].sort(key=lambda r: (-len(r["matched"]), -len(r["related"]), -len(r["transferable"]), r["ref"]))
    return {"query": req.query, "recognised": recognised, "resolved": {"skills": exp["skills"], "nodes": exp["nodes"]},
            "groups": groups}


def _summary(res: dict) -> dict:
    """The fields of one match both the student list and HR ranking show (same MatchingService result)."""
    keys = ("displayScore", "okfScore", "confidence", "matchedSkills", "missingSkills", "okfVersion", "overallScore",
            "scoreRange", "observedScore", "evidenceCoverage", "dataSufficiency", "eligibilityStatus",
            "eligibilityReasons", "partialSkills", "unverifiedSkills", "jobVersion", "calculatedAt")
    out = {k: res.get(k) for k in keys}
    out["matchedSkills"] = out["matchedSkills"] or []
    out["missingSkills"] = out["missingSkills"] or []
    return out


class RecommendRequest(BaseModel):
    cvVersionId: str = Field(min_length=1, max_length=36)
    limit: int = Field(default=10, ge=1, le=30)
    # ADR-0008: the CV's sectors, decided by Core (jobs/domain/sectors.ts). None = no filter (older Core).
    sectors: list[str] | None = Field(default=None, max_length=10)


MAX_RECOMMEND_JOBS = 100
# Jobs of one recommendation scored at the same time (shares the 10-connection DB pool with other requests).
RECOMMEND_PARALLEL = 4


@router.post("/recommend")
async def recommend(req: RecommendRequest):
    """Open jobs ranked by OKF for one student's current CV (student "Việc phù hợp"). Same cached match as the job
    detail page, so the score on both pages is the same. Only jobs of the CV's sectors are considered (ADR-0008):
    a doctor's CV is never ranked against IT jobs, and the 100-job cap applies inside those sectors."""
    # The CV side (parsed data, skills, features) is read once for all jobs, not once per job (TC-PERF-API-001:
    # p50 1.26 s before). Jobs are scored a few at a time: the DB pool has 10 connections for every request.
    cv = await matching.cv_context(req.cvVersionId)
    if cv["status"] != "READY":
        return {"cvVersionId": req.cvVersionId, "results": [], "adjacent": []}
    gate = asyncio.Semaphore(RECOMMEND_PARALLEL)

    async def one(job_id: str) -> dict | None:
        async with gate:
            try:
                res = await matching.get(req.cvVersionId, job_id, cv=cv, quiet=True)
            except Exception as exc:  # one broken job must not hide the others
                log.warning("recommend: one job skipped (%s)", type(exc).__name__)
                return None
        return {"jobId": job_id, **_summary(res)} if res.get("status") == "SUCCESS" else None

    started = time.perf_counter()
    job_ids = await job_repository.open_job_ids(MAX_RECOMMEND_JOBS, req.sectors)
    ranked = [r for r in await asyncio.gather(*(one(j) for j in job_ids)) if r]
    # One log row per recommendation (cache hits of the single jobs are not logged one by one; misses still are).
    await log_ai("RECOMMEND", status="SUCCESS", latency_ms=int((time.perf_counter() - started) * 1000),
                 ref_id=req.cvVersionId)
    ranked.sort(key=lambda r: (-(r["okfScore"] or 0), -(r["evidenceCoverage"] or 0), r["jobId"]))
    # "Việc phù hợp" lists current fits only: a job whose hard requirements are known not to be met, or with no
    # evidenced overlap at all, is never used to fill the list; it can still appear under "cần học thêm".
    # A job scored with too little evidence ("Chưa đủ dữ liệu", dataSufficiency INSUFFICIENT) is not a fit either: it
    # cannot be ranked against the others, so it never takes a place in the list (s43).
    fits = [r for r in ranked if r["eligibilityStatus"] != "REQUIREMENTS_NOT_MET" and r["matchedSkills"]
            and r.get("dataSufficiency") != "INSUFFICIENT"]
    rest = [r for r in ranked if r not in fits[: req.limit]]
    return {"cvVersionId": req.cvVersionId, "results": fits[: req.limit],
            "adjacent": await _adjacent(req.cvVersionId, rest)}


async def _adjacent(cv_version_id: str, rest: list[dict]) -> list[dict]:
    """Same-domain jobs outside the top list ("Cùng lĩnh vực, cần học thêm", app/services/adjacent.py).
    Optional extra: a failure here must never hide the main recommendations."""
    candidates = [r for r in rest if len(r["matchedSkills"]) >= adjacent.MIN_MATCHED and r["missingSkills"]]
    if not candidates:
        return []
    try:
        skills = [s["name"] for s in await cv_repository.match_skills(cv_version_id)]
        relations, _ = await ontology_repository.relations()
        job_skills = {r["jobId"]: await job_repository.skills(r["jobId"]) for r in candidates}
        return adjacent.pick(skills, candidates, job_skills, relations)
    except Exception as exc:
        log.warning("recommend: adjacent skipped (%s)", type(exc).__name__)
        return []


@router.post("/jd-analysis")
async def jd_analysis(req: JdAnalysisRequest):
    """Skill suggestions for a job description, mapped onto the platform's skill dictionary. Uses the LLM when it is
    configured and answers; otherwise (no key, provider down, masking service down) a dictionary scan of the job text,
    so the employer always gets suggestions. The answer says which method was used."""
    dictionary = await skill_dictionary()
    gateway = build_gateway()
    if gateway.enabled:
        jd = f"Tiêu đề: {req.title}\nMô tả: {req.description}\nYêu cầu: {req.requirements}"[:12000]
        try:
            out = await gateway.complete(JD_ANALYSIS, {"jd": jd}, JdAnalysis, request_type="JD_ANALYSIS", timeout=60.0)
        except Exception as exc:  # disabled LLM, provider errors, timeouts: fall back below
            log.warning("jd analysis: LLM unavailable (%s), using the dictionary scan", type(exc).__name__)
        else:
            skills, unmatched, seen = [], [], set()
            for s in out.skills:
                skill_id = dictionary.normalize(s.name)
                if skill_id is None:
                    unmatched.append(s.name)
                    continue
                if skill_id in seen:
                    continue
                seen.add(skill_id)
                skills.append({"skillId": skill_id, "name": dictionary.names[skill_id], "requirement": s.requirement,
                               "minLevel": s.minLevel, "reason": s.reason})
            return {"skills": skills, "unmatched": unmatched, "warnings": out.warnings, "method": "LLM"}
    skills = jd_rule_based.suggest(dictionary, req.title, req.description, req.requirements or "")
    warnings = [] if skills else ["Không tìm thấy kỹ năng nào của danh mục trong tiêu đề, mô tả và yêu cầu."]
    return {"skills": skills, "unmatched": [], "warnings": warnings, "method": "DICTIONARY"}
