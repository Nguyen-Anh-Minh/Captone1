"""Unit tests that need no database, Redis or RabbitMQ."""
import asyncio

import pytest

from app.services.cv_parser import ats_score, estimate_experience_months, split_sections
from app.adapters.okf.adapter import OkfAdapter, OkfUnavailable
from app.adapters.okf.contract import OkfOutput
from app.core.pii import mask_pii
from app.services.skill_normalizer import SkillDictionary, clean

SKILLS = SkillDictionary.from_rows(
    [(1, "JavaScript"), (2, "C++"), (3, "C#"), (4, "Node.js"), (5, "React")],
    [(1, "js"), (4, "nodejs"), (5, "reactjs")],
)


def test_clean_keeps_cpp_and_csharp():
    assert clean("  C++ ") == "c++"
    assert clean("C#") == "c#"
    assert clean("Node.JS") == "node.js"


def test_normalize_alias_and_unknown():
    assert SKILLS.normalize("ReactJS") == 5
    assert SKILLS.normalize("JS") == 1
    assert SKILLS.normalize("Haskell") is None


def test_find_in_text():
    found = SKILLS.find_in_text("Built APIs with NodeJS and React, some C++")
    assert set(found) == {2, 4, 5}


def test_pii_masking():
    out = mask_pii("Nguyen Van A - a.nguyen@gmail.com - 0912 345 678", full_name="Nguyen Van A")
    assert "[EMAIL]" in out and "[PHONE]" in out and "[NAME]" in out
    assert "gmail" not in out


def test_sections_and_experience():
    text = "Header\nEducation\nDTU 2021-2025\nExperience\nIntern at X 2024 - 2025\nSkills\nReact"
    s = split_sections(text)
    assert "DTU" in s["education"] and "React" in s["skills"]
    assert estimate_experience_months(s["experience"]) == 12
    assert 0 <= ats_score(s, text) <= 100


def _run(coro):
    return asyncio.run(coro)


def _input():
    return OkfAdapter.build_input(
        {"skills": [{"name": "React", "proficiency": 3}], "text": "x"},
        {"skills": [{"name": "React", "requirement": "REQUIRED"}, {"name": "Docker", "requirement": "PREFERRED"}]},
    )


def test_adapter_passes_okf_output_through():
    async def fake_okf(payload):
        assert payload["job"]["skills"][0]["requirement"] == "REQUIRED"
        return {"score": 0.8, "scale_max": 1.0, "version": "okf-1"}
    out = _run(OkfAdapter(mode="test", call=fake_okf).match(_input()))
    assert out.score == 0.8 and out.version == "okf-1"
    assert OkfAdapter.display_score(out) == 80


def test_adapter_unknown_scale_gives_no_display_score():
    assert OkfAdapter.display_score(OkfOutput(score=12.3)) is None


def test_adapter_retries_once_then_fails():
    calls = []

    async def broken(payload):
        calls.append(1)
        raise ConnectionError("down")
    with pytest.raises(OkfUnavailable):
        _run(OkfAdapter(mode="test", call=broken).match(_input()))
    assert len(calls) == 2


def test_adapter_rejects_invalid_output():
    async def bad(payload):
        return {"no_score": True}
    with pytest.raises(OkfUnavailable):
        _run(OkfAdapter(mode="test", call=bad).match(_input()))


def test_split_skills_is_case_insensitive_and_keeps_job_order():
    from app.services.matching import split_skills

    job = [{"name": "Python"}, {"name": "Docker"}, {"name": "SQL"}]
    assert split_skills(job, {"python", "sql"}) == (["Python", "SQL"], ["Docker"])


def test_routes_health_and_internal_token():
    from fastapi.testclient import TestClient

    from app.main import app

    client = TestClient(app)  # no context manager: lifespan (RabbitMQ consumers) is not started
    # Consumers are not started without the lifespan, so the service reports itself degraded (still HTTP 200).
    h = client.get("/health")
    assert h.status_code == 200 and h.json()["status"].startswith("degraded")
    assert client.post("/internal/ai/match", json={"cvVersionId": "v", "jobId": "j"}).status_code == 401
