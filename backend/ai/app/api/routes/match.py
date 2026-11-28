from __future__ import annotations

from fastapi import APIRouter, Depends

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
