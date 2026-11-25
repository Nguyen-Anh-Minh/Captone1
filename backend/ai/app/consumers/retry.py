"""Retry policy of the consumers (CV_PIPELINE_PLAN P4): transient failures wait and run again, permanent ones
go to the dead-letter queue at once. Delays are per-queue TTL queues that dead-letter back to the main queue."""
from __future__ import annotations

import asyncio

RETRY_DELAYS_MS: tuple[int, ...] = (30_000, 120_000, 600_000)
RETRY_HEADER = "x-retry-count"


class TransientError(Exception):
    """Raised by a handler for a failure that is expected to clear by itself (overload, quota, network)."""


class PermanentError(Exception):
    """Raised by a handler for a failure that another try will not fix (bad input, AI disabled)."""


def retry_queue(queue: str, attempt: int) -> str:
    """Name of the delay queue used before attempt `attempt` (1-based)."""
    return f"{queue}.retry.{RETRY_DELAYS_MS[attempt - 1] // 1000}s"


def is_transient(exc: BaseException) -> bool:
    if isinstance(exc, PermanentError):
        return False
    if isinstance(exc, (TransientError, asyncio.TimeoutError, ConnectionError, OSError)):
        return True
    # Library errors that are not OSError subclasses: redis ConnectionError/TimeoutError, botocore
    # EndpointConnectionError / ConnectTimeoutError, aiomysql OperationalError (lost connection) ...
    names = {cls.__name__ for cls in type(exc).__mro__}
    if any("Connection" in n or "Timeout" in n or n == "OperationalError" for n in names):
        return True
    status = getattr(exc, "status", None)  # ProviderRejected from the LLM Gateway
    if isinstance(status, int):
        return status in (408, 429, 500, 502, 503, 504)
    text = str(exc).lower()
    return any(word in text for word in ("timed out", "temporarily", "connect", "name or service not known"))


def next_attempt(retry_count: int, exc: BaseException) -> int | None:
    """The delay-queue attempt number to use next, or None when the message should give up."""
    if not is_transient(exc) or retry_count >= len(RETRY_DELAYS_MS):
        return None
    return retry_count + 1
