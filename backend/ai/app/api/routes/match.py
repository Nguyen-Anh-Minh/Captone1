from __future__ import annotations

from fastapi import APIRouter, Depends

from ...repositories import ontology_repository
from ...schemas.match import MatchRequest, SimulateRequest
from ...services.matching import MatchingService, simulate
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
matching = MatchingService()


@router.post("/match")
async def match(req: MatchRequest):
    return await matching.get(req.cvVersionId, req.jobId, req.userId)


@router.post("/simulate")
async def simulate_match(req: SimulateRequest):
    """Hypothetical match with extra skills (MASTER PROMPT §15); never stored."""
    return await simulate(matching, req.cvVersionId, req.jobId, [s.model_dump() for s in req.addSkills])


@router.get("/okf/config")
async def okf_config():
    """Read-only view of the scoring configuration in use (Admin "Vận hành AI"): OKF version, criterion weights,
    confidence per evidence source, relevance rules, ontology version. Changing them is a code change with a new
    OKF version (part of every cache key), never a runtime setting: the same CV and job must always score the same."""
    relations, ontology_hash = await ontology_repository.relations()
    out: dict = {"mode": matching.adapter.mode, "adapterVersion": matching.adapter.version,
                 "ontology": {"hash": ontology_hash, "relations": len(relations)}}
    try:
        from okf import engine as e  # the in-process engine (OKF_MODE=python); absent in http mode
    except ImportError:
        return {**out, "engine": None}
    return {**out, "engine": {
        "version": e.VERSION,
        "criteriaWeights": e.CRITERIA_WEIGHTS,
        "requirementWeights": {"REQUIRED": e.WEIGHT_REQUIRED, "PREFERRED": e.WEIGHT_PREFERRED},
        "presenceShare": e.PRESENCE_SHARE,
        "unverifiedPrior": e.UNVERIFIED_PRIOR,
        "minDomainSkills": e.MIN_DOMAIN_SKILLS,
        "sufficiency": {"insufficientBelow": e.SUFFICIENCY[0], "limitedBelow": e.SUFFICIENCY[1]},
        "confidenceBySource": e.CONFIDENCE,
        "sourceLabels": e.SOURCE_LABEL,
        "relevanceRules": e.RELEVANCE_RULES,
    }}
