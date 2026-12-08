"""AI Service (FastAPI). Internal only: reachable from Core on the private network (Design §2.8)."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from .api.routes import assessment, assistant, cv, employer, health, learning_plan, market, match
from .consumers.runner import run_consumers
from .core.logging import configure_logging, request_id, use_request_id

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(run_consumers())
    yield
    task.cancel()


app = FastAPI(title="SSCIP AI Service", lifespan=lifespan)


@app.middleware("http")
async def correlation_id(request: Request, call_next):
    use_request_id(request.headers.get("x-request-id"))
    response = await call_next(request)
    response.headers["x-request-id"] = request_id.get()
    return response


app.include_router(health.router)
app.include_router(match.router)
app.include_router(cv.router)
app.include_router(assistant.router)
app.include_router(assessment.router)
app.include_router(learning_plan.router)
app.include_router(employer.router)
app.include_router(market.router)
