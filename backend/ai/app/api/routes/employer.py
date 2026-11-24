"""Employer-side AI (docs/VERIFIED_HIRING_PLAN.md §5): talent ranking with OKF, job-description analysis."""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ...adapters.llm_gateway import JD_ANALYSIS, LlmDisabled, build_gateway, describe_failure
from ...schemas.jd_analysis import JdAnalysis, JdAnalysisRequest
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
        ranked.append({
            "ref": c.ref, "displayScore": res.get("displayScore"), "okfScore": res.get("okfScore"),
            "confidence": res.get("confidence"), "matchedSkills": res.get("matchedSkills", []),
            "missingSkills": res.get("missingSkills", []), "factors": res.get("factors", []),
            "okfVersion": res.get("okfVersion"),
        })
    ranked.sort(key=lambda r: (-(r["okfScore"] or 0), -(r["confidence"] or 0), r["ref"]))
    return {"jobId": req.jobId, "results": ranked}


@router.post("/jd-analysis")
async def jd_analysis(req: JdAnalysisRequest):
    """Skill suggestions for a job description, mapped onto the platform's skill dictionary."""
    gateway = build_gateway()
    if not gateway.enabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa phân tích được tin tuyển dụng.")
    jd = f"Tiêu đề: {req.title}\nMô tả: {req.description}\nYêu cầu: {req.requirements}"[:12000]
    try:
        out = await gateway.complete(JD_ANALYSIS, {"jd": jd}, JdAnalysis, request_type="JD_ANALYSIS", timeout=60.0)
    except LlmDisabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY).") from None
    except Exception as exc:
        log.warning("jd analysis failed: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail=describe_failure(exc)) from exc
    dictionary = await skill_dictionary()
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
    return {"skills": skills, "unmatched": unmatched, "warnings": out.warnings}
