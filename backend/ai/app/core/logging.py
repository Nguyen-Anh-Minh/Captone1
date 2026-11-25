from __future__ import annotations

import logging
import re
import uuid
from contextvars import ContextVar

# Correlation id of the Core request or event being handled (Core sends `x-request-id`, events carry `traceId`).
request_id: ContextVar[str] = ContextVar("request_id", default="-")
_SAFE = re.compile(r"^[A-Za-z0-9._-]{8,64}$")


def use_request_id(value: object) -> str:
    """Set the id for the current task: the given one when it is well formed, otherwise a new one."""
    rid = value if isinstance(value, str) and _SAFE.match(value) else uuid.uuid4().hex
    request_id.set(rid)
    return rid


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id.get()
        return True


def configure_logging() -> None:
    """Plain structured-ish lines with the correlation id; never log CV content or tokens."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [req %(request_id)s] %(name)s %(message)s")
    for handler in logging.getLogger().handlers:
        handler.addFilter(_RequestIdFilter())
