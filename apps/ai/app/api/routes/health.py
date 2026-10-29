from __future__ import annotations

from fastapi import APIRouter

from ...config import settings

router = APIRouter()


@router.get("/health")
async def health():
    return {"status": "ok", "okfMode": settings.okf_mode}
