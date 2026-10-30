from __future__ import annotations

from pydantic import BaseModel


class MatchRequest(BaseModel):
    cvVersionId: str
    jobId: str
    userId: str | None = None
