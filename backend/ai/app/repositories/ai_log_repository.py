"""ai_activity_logs (AD-06). Never stores CV content."""
from __future__ import annotations

from .database import execute


async def log_ai(request_type: str, *, status: str, latency_ms: int, user_id=None, ref_id=None,
                 cache_hit=False, llm_called=False, provider_model=None, error_code=None,
                 tokens_in=None, tokens_out=None, cost_usd=None, queue_ms=None) -> None:
    """`queue_ms`: time the triggering event waited between the business change and this worker (P6)."""
    await execute(
        """INSERT INTO ai_activity_logs (request_type, user_id, ref_id, status, cache_hit, llm_called,
                                         provider_model, tokens_in, tokens_out, cost_usd, latency_ms, error_code,
                                         queue_ms)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
        request_type, user_id, ref_id, status, cache_hit, llm_called, provider_model,
        tokens_in, tokens_out, cost_usd, latency_ms, error_code, queue_ms,
    )
