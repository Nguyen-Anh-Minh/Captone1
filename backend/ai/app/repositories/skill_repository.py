"""Skill catalog reads (owned by Core). Only through the read-contract views of migration 0018 (docs/adr/0003)."""
from __future__ import annotations

from .database import fetch


async def active_skills() -> list[tuple[int, str]]:
    rows = await fetch("SELECT id, canonical_name FROM v_ai_skills WHERE is_active")
    return [(r["id"], r["canonical_name"]) for r in rows]


async def aliases() -> list[tuple[int, str]]:
    rows = await fetch("SELECT skill_id, alias FROM v_ai_skill_aliases")
    return [(r["skill_id"], r["alias"]) for r in rows]
