"""TC-PERF-API-001: the highlights answer of a settled CV version is served from Redis; PENDING is never cached."""
from __future__ import annotations

import asyncio

from app.api.routes import cv as route
from app.schemas.cv_highlights import HighlightsRequest


def wire(monkeypatch, parsed):
    store: dict[str, dict] = {}
    reads: list[str] = []

    async def get_h(v):
        return store.get(v)

    async def set_h(v, a):
        store[v] = a

    async def parse_state(v):
        reads.append(v)
        return ("PARSED", parsed)

    async def others(p):
        return []

    monkeypatch.setattr(route.cache, "get_highlights", get_h)
    monkeypatch.setattr(route.cache, "set_highlights", set_h)
    monkeypatch.setattr(route.cv_repository, "parse_state", parse_state)
    monkeypatch.setattr(route, "_other_skills", others)
    monkeypatch.setattr(route, "may_send_cv_content", lambda: False)
    return store, reads


def test_settled_answer_is_read_once(monkeypatch):
    store, reads = wire(monkeypatch, {"highlights": {"summary": "x"}})
    req = HighlightsRequest(fullName=None)
    a = asyncio.run(route.highlights("v1", req))
    b = asyncio.run(route.highlights("v1", req))
    assert a == b and a["highlightsStatus"] == "READY"
    assert reads == ["v1"]                     # parsed_data loaded once


def test_pending_is_not_cached(monkeypatch):
    store, reads = wire(monkeypatch, {"highlightsStatus": "PENDING", "masked": {}})
    asyncio.run(route.highlights("v1", HighlightsRequest(fullName=None)))
    asyncio.run(route.highlights("v1", HighlightsRequest(fullName=None)))
    assert "v1" not in store and reads == ["v1", "v1"]
