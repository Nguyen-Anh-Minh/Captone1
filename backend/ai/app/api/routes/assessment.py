from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException

from ...adapters.llm_gateway import LlmDisabled, LlmOutputInvalid, build_gateway, describe_failure
from ...schemas.assessment import AssessmentBankRequest, AssessmentBankResponse
from ...services.assessment_bank import BankTooWeak, generate_bank
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("assessment")


@router.post("/assessment-bank", response_model=AssessmentBankResponse)
async def assessment_bank(req: AssessmentBankRequest) -> AssessmentBankResponse:
    """Question bank for one skill. Core stores it as an AI_GENERATED rubric and grades it itself."""
    gateway = build_gateway()
    if not gateway.enabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được bài đánh giá cho kỹ năng này.")
    try:
        return await generate_bank(gateway, req.skillName, req.category)
    except LlmDisabled:
        raise HTTPException(status_code=503, detail="Chưa cấu hình AI (LLM_API_KEY) nên chưa tạo được bài đánh giá cho kỹ năng này.") from None
    except (BankTooWeak, LlmOutputInvalid):
        raise HTTPException(status_code=503, detail="AI chưa tạo được bộ câu hỏi đủ tin cậy cho kỹ năng này. Vui lòng thử lại sau ít phút.") from None
    except Exception as exc:
        log.warning("assessment bank generation failed for one skill: %s", type(exc).__name__ + ": " + str(exc)[:200])
        raise HTTPException(status_code=503, detail=describe_failure(exc)) from exc
