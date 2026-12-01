"""Universal career taxonomy (Core tables career_nodes / skill_career_nodes, migration 0031; read-only here through
the read contract). Small: loaded whole and kept 5 minutes, like the ontology."""
from __future__ import annotations

import time
from typing import Any

from .cv_repository import MIN_SKILL_CONFIDENCE
from .database import fetch
from . import ontology_repository, skill_repository
from ..services.career_search import CareerIndex

TTL_SECONDS = 300
_cache: tuple[float, CareerIndex] | None = None


async def index() -> CareerIndex:
    global _cache
    if _cache and time.monotonic() - _cache[0] < TTL_SECONDS:
        return _cache[1]
    nodes: list[dict[str, Any]] = await fetch(
        "SELECT id, parent_id, kind, name, name_en, aliases, industry FROM v_ai_career_nodes")
    links = await fetch("SELECT skill_id, node_id FROM v_ai_skill_career_nodes")
    skills = await fetch("SELECT id, canonical_name, sector FROM v_ai_skills WHERE is_active")
    aliases = await skill_repository.aliases()
    relations, _ = await ontology_repository.relations()
    idx = CareerIndex.build(nodes, links, skills, aliases, relations)
    _cache = (time.monotonic(), idx)
    return idx


async def candidate_skills(cv_version_id: str) -> tuple[str | None, set[int]]:
    """(parse status, confident skill ids) of one CV version; skills of an unparsed CV are not guessed."""
    rows = await fetch(
        """SELECT v.parse_status AS status, cs.skill_id, cs.confidence, cs.confirmed_by_user
             FROM cv_versions v LEFT JOIN cv_skills cs ON cs.cv_version_id = v.id
            WHERE v.id = %s""", cv_version_id)
    if not rows:
        return None, set()
    ids = {int(r["skill_id"]) for r in rows if r["skill_id"] is not None
           and (r["confirmed_by_user"] or (r["confidence"] if r["confidence"] is not None else 1) >= MIN_SKILL_CONFIDENCE)}
    return rows[0]["status"], ids
