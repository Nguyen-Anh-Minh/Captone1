"""AI Service (FastAPI). Internal only: reachable from Core on the private network (Design §2.8)."""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

from .config import settings
from .consumer import run_consumers
from .matching import MatchingService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(run_consumers())
    yield
    task.cancel()


app = FastAPI(title="SSCIP AI Service", lifespan=lifespan)
matching = MatchingService()


def internal_only(x_internal_token: str = Header(default="")) -> None:
    if not settings.internal_token or x_internal_token != settings.internal_token:
        raise HTTPException(status_code=401, detail="Internal endpoint")


class MatchRequest(BaseModel):
    cvVersionId: str
    jobId: str
    userId: str | None = None


@app.get("/health")
async def health():
    return {"status": "ok", "okfMode": settings.okf_mode}


@app.post("/internal/ai/match", dependencies=[Depends(internal_only)])
async def match(req: MatchRequest):
    return await matching.get(req.cvVersionId, req.jobId, req.userId)
