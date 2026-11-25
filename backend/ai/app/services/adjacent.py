""""Cùng lĩnh vực, cần học thêm" (docs/demo-data/README.md §5, hướng A).

Picks open jobs that are NOT in the student's top recommendations but belong to the same domain as their profile,
so a student can see where they could move next (Android -> iOS) together with what they still lack. It never
changes an OKF score: the score shown is the same cached match as everywhere else.

A domain is an "umbrella" skill in the ontology: an IMPLIES target with at least UMBRELLA_MIN_SOURCES incoming
IMPLIES edges of weight >= UMBRELLA_MIN_WEIGHT (e.g. Android ⇒ Mobile Development ⇐ iOS). A job is adjacent when
  - one of its REQUIRED skills the student is missing belongs to a domain the student's profile also belongs to,
  - and the student already matches at least MIN_MATCHED of its skills.
Pure functions, no I/O: the route loads the data.
"""
from __future__ import annotations

import unicodedata
from typing import Any

UMBRELLA_MIN_WEIGHT = 0.8
UMBRELLA_MIN_SOURCES = 2
MIN_MATCHED = 2
LIMIT = 5


def fold(name: str) -> str:
    text = unicodedata.normalize("NFD", name or "")
    return "".join(c for c in text if unicodedata.category(c) != "Mn").lower().strip()


def umbrellas(relations: list[dict[str, Any]]) -> dict[str, tuple[str, set[str]]]:
    """folded umbrella -> (display name, folded skills that imply it)."""
    found: dict[str, tuple[str, set[str]]] = {}
    for r in relations:
        if r.get("relation") == "IMPLIES" and float(r.get("weight") or 0) >= UMBRELLA_MIN_WEIGHT:
            name, sources = found.setdefault(fold(r["to"]), (r["to"], set()))
            sources.add(fold(r["from"]))
    return {k: v for k, v in found.items() if len(v[1]) >= UMBRELLA_MIN_SOURCES}


def domains(skill_names: list[str], umb: dict[str, tuple[str, set[str]]]) -> set[str]:
    """Folded umbrellas the given skills belong to (having the umbrella itself counts)."""
    keys = {fold(n) for n in skill_names}
    return {u for u, (_, sources) in umb.items() if u in keys or keys & sources}


def pick(candidate_skills: list[str], rest: list[dict[str, Any]], job_skills: dict[str, list[dict[str, Any]]],
         relations: list[dict[str, Any]], limit: int = LIMIT) -> list[dict[str, Any]]:
    """rest = ranked recommendation rows outside the top list ({jobId, okfScore, matchedSkills, missingSkills, ...})."""
    umb = umbrellas(relations)
    mine = domains(candidate_skills, umb)
    if not mine:
        return []
    out = []
    for row in rest:
        if len(row.get("matchedSkills") or []) < MIN_MATCHED:
            continue
        missing = {fold(m) for m in row.get("missingSkills") or []}
        required_missing = [s["name"] for s in job_skills.get(row["jobId"], [])
                            if s.get("requirement") != "PREFERRED" and fold(s["name"]) in missing]
        shared = mine & domains(required_missing, umb)
        if not shared:
            continue
        out.append({**row, "sharedDomains": sorted(umb[u][0] for u in shared), "missingRequired": required_missing})
    out.sort(key=lambda r: (-len(r["matchedSkills"]), -(r.get("okfScore") or 0), r["jobId"]))
    return out[:limit]
