from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException

from ...adapters.llm_gateway import ASSISTANT_CHAT, LlmDisabled, build_gateway, describe_failure
from ...schemas.assistant import AssistantChatAnswer, AssistantChatRequest
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("assistant")


@router.post("/chat", response_model=AssistantChatAnswer)
async def chat(req: AssistantChatRequest) -> AssistantChatAnswer:
    gateway = build_gateway()
    if not gateway.enabled:
        raise HTTPException(status_code=503, detail="Trợ lý Gemini chưa được cấu hình API key.")

    # Normalize Pydantic ChatTurn instances to dictionaries before formatting.
    # Requests can contain dict-backed values, so attribute access is unsafe here.
    turns = [turn.model_dump() for turn in req.history]
    turns.append({"role": "user", "content": req.message})
    turns = turns[-20:]
    conversation = "\n".join(
        f"{'Ứng viên' if turn['role'] == 'user' else 'Trợ lý'}: {turn['content']}"
        for turn in turns
    )
    try:
        return await gateway.complete(
            ASSISTANT_CHAT,
            {"conversation": conversation, "context": req.context or "Không có dữ liệu hồ sơ."},
            AssistantChatAnswer,
            request_type="ASSISTANT_CHAT",
            full_name=req.fullName,
            user_id=req.userId,
            ref_id=req.conversationId,
        )
    except LlmDisabled:
        raise HTTPException(status_code=503, detail="Trợ lý Gemini chưa được cấu hình API key.") from None
    except Exception as exc:
        log.warning("Gemini assistant request failed for conversation %s: %s", req.conversationId, str(exc)[:300])
        raise HTTPException(status_code=503, detail=describe_failure(exc)) from exc
