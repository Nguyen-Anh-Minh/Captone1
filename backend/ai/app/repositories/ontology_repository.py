"""Skill ontology for OKF (Core table skill_relations, read-only here). Small table: loaded whole, kept 5 minutes."""
from __future__ import annotations

import hashlib
import json
import time
from typing import Any

from .database import fetch

TTL_SECONDS = 300
_cache: tuple[float, list[dict[str, Any]], str] | None = None


async def relations() -> tuple[list[dict[str, Any]], str]:
    """All relations as {from, to, relation, weight} and a short hash of them (part of the match cache key)."""
    global _cache
    if _cache and time.monotonic() - _cache[0] < TTL_SECONDS:
        return _cache[1], _cache[2]
    rows = await fetch(
        """SELECT a.canonical_name AS `from`, b.canonical_name AS `to`, r.relation, r.weight
             FROM skill_relations r JOIN skills a ON a.id = r.skill_id JOIN skills b ON b.id = r.related_skill_id
            WHERE a.is_active AND b.is_active ORDER BY r.id""")
    rels = [{"from": r["from"], "to": r["to"], "relation": r["relation"], "weight": float(r["weight"])} for r in rows]
    digest = hashlib.sha1(json.dumps(rels, sort_keys=True).encode()).hexdigest()[:8]
    _cache = (time.monotonic(), rels, digest)
    return rels, digest
