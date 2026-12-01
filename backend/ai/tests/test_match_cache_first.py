"""TC-PERF-API-001: with the CV context already computed, a cached (CV, job) result is returned without reading the
job's skills or building the OKF input, and a bulk caller does not write one log row per job."""
from __future__ import annotations

import asyncio

from app.services import matching as m


def test_cache_hit_skips_input_building_and_quiet_skips_the_log(monkeypatch):
    calls: list[str] = []

    async def published(job_id):
        return {"content_hash": "h", "experience_months": 0, "field": "", "description": "", "requirements": ""}

    async def qualifications(job_id):
        return []

    async def relations():
        return [], "onto"

    async def skills(job_id):
        calls.append("skills")
        return []

    async def get_match(key):
        calls.append(key)
        return {"status": "SUCCESS", "okfScore": 0.5}

    async def log_ai(*a, **k):
        calls.append("log")

    monkeypatch.setattr(m.job_repository, "published", published)
    monkeypatch.setattr(m.job_repository, "qualifications", qualifications)
    monkeypatch.setattr(m.job_repository, "skills", skills)
    monkeypatch.setattr(m.ontology_repository, "relations", relations)
    monkeypatch.setattr(m.cache, "get_match", get_match)
    monkeypatch.setattr(m, "log_ai", log_ai)
    svc = m.MatchingService()
    cv = {"status": "READY", "features": {"skills": []}, "levels": "L", "parser": "2"}
    out = asyncio.run(svc.get("cv1", "j1", cv=cv, quiet=True))
    assert out["okfScore"] == 0.5
    assert "skills" not in calls and "log" not in calls
    # Same key layout as prepare(): OKF version | ontology | CV levels | parse structure (+q when qualifications known)
    assert calls[0].endswith(f"{svc.adapter.version}|onto|L|p2q") or "onto|L|p2q" in calls[0]
