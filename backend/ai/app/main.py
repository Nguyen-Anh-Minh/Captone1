"""AI Service (FastAPI). Internal only: reachable from Core on the private network (Design §2.8)."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .api.routes import assessment, assistant, cv, employer, health, learning_plan, match
from .consumers.runner import run_consumers
from .core.logging import configure_logging

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(run_consumers())
    yield
    task.cancel()


app = FastAPI(title="SSCIP AI Service", lifespan=lifespan)
app.include_router(health.router)
app.include_router(match.router)
app.include_router(cv.router)
app.include_router(assistant.router)
app.include_router(assessment.router)
app.include_router(learning_plan.router)
app.include_router(employer.router)
