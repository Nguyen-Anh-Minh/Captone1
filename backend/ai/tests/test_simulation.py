"""Career What-If (MASTER PROMPT §15): hypothetical skills go through the real OKF engine on a COPY of the input and
nothing is persisted (no match_results row, no cache). Synthetic data only."""
from __future__ import annotations

import asyncio

from app.adapters.okf.adapter import OkfAdapter
from app.services import matching as m


class FakeService:
    """MatchingService with prepare()/get() replaced; the adapter is the real python OKF engine."""

    def __init__(self, okf_input):
        self.adapter = OkfAdapter()
        self._input = okf_input
        self.persisted = False

    async def prepare(self, cv, job):
        return {"status": "READY", "input": self._input, "job": {"content_hash": "h"}, "jobSkills": [], "cvSkills": []}

    async def get(self, cv, job):
        out = await self.adapter.match(self._input)
        return {"status": "SUCCESS", "matchedSkills": out.matched_skills or [], "missingSkills": out.missing_skills or [],
                **m.explanation(out, cv, job, "h")}


def _input():
    payload = {
        "candidate": {"skills": [{"name": "Excel", "level_source": "CV"}], "experience_state": "NONE_DECLARED"},
        "job": {"skills": [{"name": "Excel", "requirement": "REQUIRED"}, {"name": "Kế toán thuế", "requirement": "REQUIRED"}],
                "sector": "Kế toán - Tài chính", "title": "Kế toán viên"},
        "relations": [],
    }
    return OkfAdapter.build_input(payload["candidate"], payload["job"], payload["relations"])


def test_adding_a_missing_required_skill_raises_the_hypothetical_score_and_changes_nothing_real(monkeypatch):
    written = []
    monkeypatch.setattr(m.match_repository, "upsert", lambda *a, **k: written.append(a))
    monkeypatch.setattr(m.cache, "set_match", lambda *a, **k: written.append(a))
    okf_input = _input()
    before_skills = [s.name for s in okf_input.candidate.skills]
    svc = FakeService(okf_input)
    res = asyncio.run(m.simulate(svc, "cv1", "job1", [{"name": "Kế toán thuế", "sector": "Kế toán - Tài chính"}]))
    assert res["status"] == "SUCCESS" and res["hypothetical"] is True
    assert res["addedSkills"] == ["Kế toán thuế"]
    assert res["after"]["overallScore"] > res["before"]["overallScore"]
    assert "Kế toán thuế" in res["newlyMatched"]
    # the real input object (and so the real profile) is untouched, nothing is persisted
    assert [s.name for s in okf_input.candidate.skills] == before_skills
    assert written == []


def test_a_skill_already_owned_is_reported_not_added_and_the_limit_is_enforced():
    svc = FakeService(_input())
    res = asyncio.run(m.simulate(svc, "cv1", "job1", [{"name": "excel"}]))
    assert res["alreadyHad"] == ["excel"] and res["addedSkills"] == []
    assert res["after"]["overallScore"] == res["before"]["overallScore"]
    too_many = [{"name": f"S{i}"} for i in range(m.MAX_SIMULATED_SKILLS + 1)]
    assert asyncio.run(m.simulate(svc, "cv1", "job1", too_many))["status"] == "INVALID"
