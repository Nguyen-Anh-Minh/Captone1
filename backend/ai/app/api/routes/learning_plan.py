from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException

from ...adapters.llm_gateway import LEARNING_PLAN, LlmDisabled, LlmGateway, LlmOutputInvalid, build_gateway, describe_failure
from ...schemas.learning_plan import LearningPlan, LearningPlanRequest, LearningPlanResponse
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("learning-plan")


@router.post("/learning-plan", response_model=LearningPlanResponse)
async def learning_plan(req: LearningPlanRequest) -> LearningPlanResponse:
    """Learning plan for one skill and target level. Only the skill name goes to the model (no personal data)."""
    gateway = build_gateway()
    if not gateway.enabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được kế hoạch học.")
    skill = f"{req.skillName} ({req.category})" if req.category else req.skillName
    try:
        plan = await _plan_with_retry(gateway, skill, req.targetLevel)
    except LlmDisabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được kế hoạch học.") from None
    except Exception as exc:
        log.warning("learning plan generation failed for one skill: %s", type(exc).__name__ + ": " + str(exc)[:200])
        raise HTTPException(status_code=503, detail=describe_failure(exc)) from exc
    return LearningPlanResponse(plan=plan, model=f"{LEARNING_PLAN.id}@{LEARNING_PLAN.version}")


async def _plan_with_retry(gateway: LlmGateway, skill: str, target_level: int) -> LearningPlan:
    """One more try when the model's answer does not fit the plan shape."""
    for attempt in range(2):
        try:
            return await gateway.complete(LEARNING_PLAN, {"skill": skill, "target_level": str(target_level)}, LearningPlan,
                                          request_type="LEARNING_PLAN", timeout=60.0)
        except LlmOutputInvalid:
            if attempt == 1:
                raise
    raise LlmOutputInvalid("no attempt made")
