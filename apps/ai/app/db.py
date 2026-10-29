"""aiomysql pool, small query helpers + skill dictionary cache (MySQL 8, ADR-05/ADR-10).

The AI Service writes only AI-owned data. UUIDs are generated here (CHAR(36)),
JSON columns are written with json.dumps and decoded with `loads_json`.
"""
from __future__ import annotations

import json
import time
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator
from urllib.parse import unquote, urlparse

import aiomysql

from .config import settings
from .skills import SkillDictionary

_pool: aiomysql.Pool | None = None
_dict: SkillDictionary | None = None
_dict_loaded = 0.0


def _connect_kwargs(url: str) -> dict[str, Any]:
    u = urlparse(url)
    return {
        "host": u.hostname or "localhost",
        "port": u.port or 3306,
        "user": unquote(u.username or ""),
        "password": unquote(u.password or ""),
        "db": u.path.lstrip("/"),
        "charset": "utf8mb4",
        "init_command": "SET time_zone = '+00:00'",
    }


async def pool() -> aiomysql.Pool:
    global _pool
    if _pool is None:
        _pool = await aiomysql.create_pool(minsize=1, maxsize=10, autocommit=True,
                                           **_connect_kwargs(settings.database_url))
    return _pool


def loads_json(value: Any) -> Any:
    """MySQL JSON columns come back as str."""
    return json.loads(value) if isinstance(value, (str, bytes)) else value


def dumps_json(value: Any) -> str | None:
    return None if value is None else json.dumps(value)


async def fetch(sql: str, *args: Any) -> list[dict[str, Any]]:
    async with (await pool()).acquire() as conn, conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(sql, args)
        return list(await cur.fetchall())


async def fetchrow(sql: str, *args: Any) -> dict[str, Any] | None:
    rows = await fetch(sql, *args)
    return rows[0] if rows else None


async def execute(sql: str, *args: Any) -> int:
    """Returns the number of affected rows."""
    async with (await pool()).acquire() as conn, conn.cursor() as cur:
        return await cur.execute(sql, args)


@asynccontextmanager
async def transaction() -> AsyncIterator[aiomysql.Cursor]:
    async with (await pool()).acquire() as conn:
        await conn.begin()
        try:
            async with conn.cursor() as cur:
                yield cur
            await conn.commit()
        except BaseException:
            await conn.rollback()
            raise


async def skill_dictionary() -> SkillDictionary:
    """Refreshed every 10 minutes (Design §3.3)."""
    global _dict, _dict_loaded
    if _dict is None or time.time() - _dict_loaded > 600:
        skills = await fetch("SELECT id, canonical_name FROM skills WHERE is_active")
        aliases = await fetch("SELECT skill_id, alias FROM skill_aliases")
        _dict = SkillDictionary.from_rows([(r["id"], r["canonical_name"]) for r in skills],
                                          [(r["skill_id"], r["alias"]) for r in aliases])
        _dict_loaded = time.time()
    return _dict


async def log_ai(request_type: str, *, status: str, latency_ms: int, user_id=None, ref_id=None,
                 cache_hit=False, llm_called=False, provider_model=None, error_code=None) -> None:
    """ai_activity_logs (AD-06). Never stores CV content."""
    await execute(
        """INSERT INTO ai_activity_logs (request_type, user_id, ref_id, status, cache_hit, llm_called,
                                         provider_model, latency_ms, error_code)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
        request_type, user_id, ref_id, status, cache_hit, llm_called, provider_model, latency_ms, error_code,
    )
