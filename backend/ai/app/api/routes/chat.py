import json
import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from ..deps import internal_only
from ...core.pii import mask_pii
from ...adapters.llm_gateway import build_gateway, PromptTemplate

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("chat")

class ChatRequest(BaseModel):
    message: str
    userId: str | None = None

class ChatResponse(BaseModel):
    reply: str

CHAT_PROMPT = PromptTemplate(
    id="assistant-chat",
    version="1",
    template="Bạn là trợ lý tư vấn nghề nghiệp. Trả lời câu hỏi sau bằng tiếng Việt: {message}"
)

@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    safe_message = mask_pii(req.message)
    gateway = build_gateway()
    
    if not gateway.enabled:
        return ChatResponse(reply="Trợ lý AI chưa được cấu hình (thiếu API Key).")

    try:
        # Gọi LLM Gateway
        completion = await gateway._provider.complete(
            CHAT_PROMPT.render(message=safe_message)
        )
        raw_text = completion.text.strip()
        
        # --- XỬ LÝ KẾT QUẢ ---
        try:
            # Cố gắng parse JSON (nếu Gemini trả về JSON)
            clean_text = raw_text
            if clean_text.startswith("```json"):
                clean_text = clean_text[7:]
            if clean_text.startswith("```"):
                clean_text = clean_text[3:]
            if clean_text.endswith("```"):
                clean_text = clean_text[:-3]
            
            data = json.loads(clean_text.strip())
            if "reply" in data:
                return ChatResponse(reply=data["reply"])
            else:
                return ChatResponse(reply=str(list(data.values())[0]))
                
        except json.JSONDecodeError:
            # Nếu không phải JSON, trả về nguyên văn (Gemini hay trả về văn bản trực tiếp)
            return ChatResponse(reply=raw_text)

    except Exception as e:
        # --- CHIẾN THUẬT FALLBACK ---
        # Nếu Gemini sập (503) hoặc lỗi mạng, trả về câu trả lời thân thiện
        log.error(f"Gemini API Error (Fallback triggered): {str(e)}")
        fallback_reply = (
            "Xin lỗi bạn, hiện tại hệ thống AI đang quá tải hoặc gặp sự cố kết nối tạm thời. "
            "Bạn vui lòng thử lại sau ít phút nhé! "
            f"(Câu hỏi của bạn đã được ghi nhận an toàn: '{safe_message}')"
        )
        return ChatResponse(reply=fallback_reply)