"""Redis cache of match results (ADR-06)."""
from __future__ import annotations

import json
from typing import Any

import redis.asyncio as aioredis

from ..config import settings

_redis = aioredis.from_url(settings.redis_url, decode_responses=True)


def match_key(cv_version_id: str, job_id: str, content_hash: str, model_version: str = "unknown") -> str:
    """
    A new CV version, job content, or model version changes the key, 
    so stale results are never served.
    """
    return f"match:{cv_version_id}:{job_id}:{content_hash}:{model_version}"


async def get_match(key: str) -> dict[str, Any] | None:
    cached = await _redis.get(key)
    return json.loads(cached) if cached else None


async def set_match(key: str, result: dict[str, Any]) -> None:
    await _redis.set(key, json.dumps(result), ex=settings.match_cache_ttl)


async def invalidate_cv(cv_version_id: str) -> None:
    async for k in _redis.scan_iter(f"match:{cv_version_id}:*"):
        await _redis.delete(k)


async def invalidate_job(job_id: str) -> None:
    async for k in _redis.scan_iter(f"match:*:{job_id}:*"):
     await _redis.delete(k)