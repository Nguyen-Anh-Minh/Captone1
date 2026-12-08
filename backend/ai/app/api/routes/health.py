from __future__ import annotations

from fastapi import APIRouter

from ...config import settings
from ...consumers.runner import STATE

router = APIRouter()


@router.get("/health")
async def health():
    """HTTP 200 while the API answers (container health). `status` is "degraded" when the queue consumers are not
    connected, so the Admin "Vận hành AI" page shows the AI Service as not working even though it answers."""
    status = "ok" if STATE["connected"] else "degraded: queue consumers not connected"
    return {"status": status, "okfMode": settings.okf_mode, "consumers": {**STATE}}
