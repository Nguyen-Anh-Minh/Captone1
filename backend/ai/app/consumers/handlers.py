"""Event handlers (Design §2.5). Idempotent: re-processing a message is safe."""
from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Awaitable, Callable

from ..adapters import cache, storage
from ..repositories import cv_repository
from ..repositories.ai_log_repository import log_ai
from ..services.cv_parser import CvParseError, ats_score, extract_text, parse_cv
from ..services.skill_normalizer import skill_dictionary

log = logging.getLogger("consumer")

Publish = Callable[[str, dict[str, Any]], Awaitable[None]]


async def handle_cv_uploaded(event: dict[str, Any], publish: Publish) -> None:
    started = time.perf_counter()
    vid = event["cvVersionId"]
    if not await cv_repository.claim_for_parsing(vid):
        return  # already processed or in progress (idempotency)
    try:
        data = await storage.read_object(event["storageKey"])
        text = await asyncio.to_thread(extract_text, data, event["mimeType"])
        parsed, found = parse_cv(text, await skill_dictionary())
        await cv_repository.save_parsed(vid, parsed, found, ats_score(parsed["sections"], text))
        status = "PARSED"
    except CvParseError as e:
        await cv_repository.mark_failed(vid, str(e))
        status = "FAILED"
    except Exception:
        log.exception("CV parsing failed for %s", vid)
        await cv_repository.mark_failed(vid, "Internal parsing error")
        status = "FAILED"
    await cache.invalidate_cv(vid)
    await log_ai("CV_PARSE", status="SUCCESS" if status == "PARSED" else "FAILED",
                 latency_ms=int((time.perf_counter() - started) * 1000), ref_id=vid)
    await publish("cv.parsed", {"cvVersionId": vid, "status": status})


async def handle_job_changed(event: dict[str, Any], publish: Publish) -> None:
    # Job skills come from the HR form (job_skills). Embedding + OpenSearch indexing: TODO (SYS-03, SYS-06).
    await cache.invalidate_job(event["jobId"])


# (queue, routing key) -> handler
HANDLERS: dict[tuple[str, str], Callable[[dict[str, Any], Publish], Awaitable[None]]] = {
    ("ai.cv-uploaded", "cv.uploaded"): handle_cv_uploaded,
    ("ai.job-published", "job.published"): handle_job_changed,
    ("ai.job-updated", "job.updated"): handle_job_changed,
}
