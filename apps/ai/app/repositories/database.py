"""aiomysql pool and small query helpers (MySQL 8, ADR-05/ADR-10).

The AI Service writes only AI-owned data. UUIDs are generated here (CHAR(36)),
JSON columns are written with json.dumps and decoded with `loads_json`.
"""
from __future__ import annotations

import json
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator
from urllib.parse import unquote, urlparse

import aiomysql

from ..config import settings

_pool: aiomysql.Pool | None = None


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
