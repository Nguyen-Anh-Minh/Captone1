"""Skill catalog reads (owned by Core; read-only here)."""
from __future__ import annotations

from .database import fetch


async def active_skills() -> list[tuple[int, str]]:
    rows = await fetch("SELECT id, canonical_name FROM skills WHERE is_active")
    return [(r["id"], r["canonical_name"]) for r in rows]


async def aliases() -> list[tuple[int, str]]:
    rows = await fetch("SELECT skill_id, alias FROM skill_aliases")
    return [(r["skill_id"], r["alias"]) for r in rows]
