from __future__ import annotations

from fastapi import APIRouter, Depends

from ...schemas.match import MatchRequest
from ...services.matching import MatchingService
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
matching = MatchingService()


@router.post("/match")
async def match(req: MatchRequest):
    return await matching.get(req.cvVersionId, req.jobId, req.userId)
