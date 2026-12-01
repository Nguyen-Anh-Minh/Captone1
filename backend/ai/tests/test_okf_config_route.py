"""Admin "Vận hành AI": the scoring configuration is readable and matches the engine constants (read-only)."""
from __future__ import annotations

import asyncio

from app.api.routes import match as route
from okf import engine


def test_okf_config_reports_the_engine_constants(monkeypatch):
    async def relations():
        return [{"from": "a", "to": "b"}], "hash1"
    monkeypatch.setattr(route.ontology_repository, "relations", relations)
    out = asyncio.run(route.okf_config())
    e = out["engine"]
    assert e["version"] == engine.VERSION and e["criteriaWeights"] == engine.CRITERIA_WEIGHTS
    assert e["confidenceBySource"]["DECLARED"] < e["confidenceBySource"]["ASSESSED"]
    assert out["ontology"] == {"hash": "hash1", "relations": 1}
