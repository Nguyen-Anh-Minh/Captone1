"""asyncpg pool + skill dictionary cache."""
from __future__ import annotations

import json
import time

import asyncpg

from .config import settings
from .skills import SkillDictionary

_pool: asyncpg.Pool | None = None
_dict: SkillDictionary | None = None
_dict_loaded = 0.0


async def _init_conn(conn: asyncpg.Connection) -> None:
    await conn.set_type_codec("jsonb", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")


async def pool() -> asyncpg.Pool:
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(settings.database_url, min_size=1, max_size=10, init=_init_conn)
    return _pool


async def skill_dictionary() -> SkillDictionary:
    """Refreshed every 10 minutes (Design §3.3)."""
    global _dict, _dict_loaded
    if _dict is None or time.time() - _dict_loaded > 600:
        p = await pool()
        skills = await p.fetch("SELECT id, canonical_name FROM skills WHERE is_active")
        aliases = await p.fetch("SELECT skill_id, alias FROM skill_aliases")
        _dict = SkillDictionary.from_rows([(r[0], r[1]) for r in skills], [(r[0], r[1]) for r in aliases])
        _dict_loaded = time.time()
    return _dict


async def log_ai(request_type: str, *, status: str, latency_ms: int, user_id=None, ref_id=None,
                 cache_hit=False, llm_called=False, provider_model=None, error_code=None) -> None:
    """ai_activity_logs (AD-06). Never stores CV content."""
    p = await pool()
    await p.execute(
        """INSERT INTO ai_activity_logs (request_type, user_id, ref_id, status, cache_hit, llm_called,
                                         provider_model, latency_ms, error_code)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)""",
        request_type, user_id, ref_id, status, cache_hit, llm_called, provider_model, latency_ms, error_code,
    )
