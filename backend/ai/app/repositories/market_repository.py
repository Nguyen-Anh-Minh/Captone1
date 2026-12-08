"""Real job-market statistics (migration 0040): daily totals and skill mentions, read through the AI views only."""
from __future__ import annotations

from typing import Any

from .database import fetch


async def day_totals() -> list[dict[str, Any]]:
    return await fetch("SELECT day, postings FROM v_ai_market_day_totals ORDER BY day")


async def skill_days() -> list[dict[str, Any]]:
    return await fetch("SELECT day, skill, sector, in_dictionary, postings FROM v_ai_market_skill_day")


async def datasets() -> list[dict[str, Any]]:
    return await fetch("SELECT id, code, name, kind, source_url, license, period_start, period_end, row_count, imported_at, file_sha256 "
                       "FROM v_ai_market_datasets ORDER BY imported_at")
