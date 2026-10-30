from __future__ import annotations

from fastapi import Header, HTTPException

from ..config import settings


def internal_only(x_internal_token: str = Header(default="")) -> None:
    """Only the Core Service, holding INTERNAL_SERVICE_TOKEN, may call internal endpoints."""
    if not settings.internal_token or x_internal_token != settings.internal_token:
        raise HTTPException(status_code=401, detail="Internal endpoint")
