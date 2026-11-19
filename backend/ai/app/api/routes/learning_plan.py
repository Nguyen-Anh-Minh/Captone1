from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException

from ...adapters.llm_gateway import LlmDisabled, build_gateway, describe_failure
from ...schemas.learning_plan import LearningPlanRequest, LearningPlanResponse
from ...services.learning_plan import MODEL_TAG, generate_plan
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("learning-plan")


@router.post("/learning-plan", response_model=LearningPlanResponse)
async def learning_plan(req: LearningPlanRequest) -> LearningPlanResponse:
    """Synchronous variant kept for compatibility; Core now requests plans through `learning.plan.requested`."""
    gateway = build_gateway()
    if not gateway.enabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được kế hoạch học.")
    try:
        plan = await generate_plan(gateway, req.skillName, req.category, req.targetLevel)
    except LlmDisabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được kế hoạch học.") from None
    except Exception as exc:
        log.warning("learning plan generation failed for one skill: %s", type(exc).__name__ + ": " + str(exc)[:200])
        raise HTTPException(status_code=503, detail=describe_failure(exc)) from exc
    return LearningPlanResponse(plan=plan, model=MODEL_TAG)
