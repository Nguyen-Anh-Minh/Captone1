"""Redis cache of match results (ADR-06).

The cache is an optimisation only: when Redis is unreachable every call degrades (miss / no-op) and logs a
warning, so CV parsing and matching never fail because of it. Keys contain the CV version, so a new version
can never read a stale result even when invalidation was skipped.
"""
from __future__ import annotations

import json
import logging
import time
from typing import Any

import redis.asyncio as aioredis

from ..config import settings

# Short timeouts: a cache must never be slower than recomputing. TC-REL-FAULT-001 (06/12): with Redis stopped, one
# /recommend tried ~100 cache reads that each waited for a connection and the request hit Core's 30 s timeout.
_redis = aioredis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=0.5, socket_timeout=0.5)
log = logging.getLogger("cache")
# After a failure the cache is bypassed for BYPASS_S seconds instead of failing again on every key.
BYPASS_S = 15.0
_down_until = 0.0


def _skip(op: str, exc: Exception) -> None:
    global _down_until
    _down_until = time.monotonic() + BYPASS_S
    log.warning("Redis unavailable, cache %s skipped for %ss: %s", op, BYPASS_S, type(exc).__name__)


def _bypassed() -> bool:
    return time.monotonic() < _down_until


def match_key(cv_version_id: str, job_id: str, content_hash: str, model_version: str = "unknown") -> str:
    """
    A new CV version, job content, or model version changes the key, 
    so stale results are never served.
    """
    return f"match:{cv_version_id}:{job_id}:{content_hash}:{model_version}"


async def get_match(key: str) -> dict[str, Any] | None:
    if _bypassed():
        return None
    try:
        cached = await _redis.get(key)
    except Exception as exc:
        _skip("read", exc)
        return None
    return json.loads(cached) if cached else None


async def set_match(key: str, result: dict[str, Any]) -> None:
    if _bypassed():
        return
    try:
        await _redis.set(key, json.dumps(result), ex=settings.match_cache_ttl)
    except Exception as exc:
        _skip("write", exc)


async def invalidate_cv(cv_version_id: str) -> None:
    try:
        async for k in _redis.scan_iter(f"match:{cv_version_id}:*"):
            await _redis.delete(k)
        await _redis.delete(highlights_key(cv_version_id))
    except Exception as exc:
        _skip("invalidation", exc)


# Highlights answer of a CV version in a settled state (READY / SKIPPED / FAILED; never PENDING). Reading it used to
# load the whole parsed_data and rebuild the rule-based view on every profile / review page (TC-PERF-API-001).
HIGHLIGHTS_TTL_S = 600


def highlights_key(cv_version_id: str) -> str:
    return f"highlights:{cv_version_id}"


async def get_highlights(cv_version_id: str) -> dict[str, Any] | None:
    if _bypassed():
        return None
    try:
        cached = await _redis.get(highlights_key(cv_version_id))
    except Exception as exc:
        _skip("read", exc)
        return None
    return json.loads(cached) if cached else None


async def set_highlights(cv_version_id: str, answer: dict[str, Any]) -> None:
    if _bypassed():
        return
    try:
        await _redis.set(highlights_key(cv_version_id), json.dumps(answer), ex=HIGHLIGHTS_TTL_S)
    except Exception as exc:
        _skip("write", exc)


async def invalidate_highlights(cv_version_id: str) -> None:
    try:
        await _redis.delete(highlights_key(cv_version_id))
    except Exception as exc:
        _skip("invalidation", exc)


async def invalidate_job(job_id: str) -> None:
    try:
        async for k in _redis.scan_iter(f"match:*:{job_id}:*"):
            await _redis.delete(k)
    except Exception as exc:
        _skip("invalidation", exc)
