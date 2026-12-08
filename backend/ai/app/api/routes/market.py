"""Trend Intelligence (OBJ-09) and Future Skill Demand forecast (OBJ-10) over real dated postings (migration 0040).
Statistics only: no LLM, no personal data. Results are cached in memory for CACHE_S (the data changes only on import)."""
from __future__ import annotations

import time

from fastapi import APIRouter, Depends, Query

from ...repositories import market_repository as repo
from ...services import market_trends
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai/market", dependencies=[Depends(internal_only)])
CACHE_S = 600
_cache: dict[str, tuple[float, object]] = {}


async def _rows():
    hit = _cache.get("rows")
    if hit and time.monotonic() - hit[0] < CACHE_S:
        return hit[1]
    rows = (await repo.day_totals(), await repo.skill_days())
    _cache["rows"] = (time.monotonic(), rows)
    return rows


def clear_cache() -> None:
    _cache.clear()


def _datasets_view(rows: list[dict]) -> list[dict]:
    return [{"code": r["code"], "name": r["name"], "kind": r["kind"], "sourceUrl": r["source_url"], "license": r["license"],
             "periodStart": str(r["period_start"]) if r["period_start"] else None,
             "periodEnd": str(r["period_end"]) if r["period_end"] else None, "rows": r["row_count"],
             "sha256": r.get("file_sha256")} for r in rows]


@router.get("/trends")
async def trends(sector: str | None = Query(default=None, max_length=64), limit: int = Query(default=15, ge=1, le=50)):
    totals, skills = await _rows()
    out = market_trends.analyse(totals, skills, sector=sector, limit=limit)
    return {**out, "datasets": _datasets_view(await repo.datasets())}


@router.get("/forecast")
async def forecast(skills: str = Query(min_length=1, max_length=400), horizon: int = Query(default=3, ge=1, le=6)):
    names = [s.strip() for s in skills.split(",") if s.strip()][:10]
    totals, rows = await _rows()
    return market_trends.forecast(totals, rows, names, horizon)
