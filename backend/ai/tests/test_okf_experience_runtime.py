"""Regression (2026-11-28): match() passed a list instead of the Ontology to _experience(), so every dated work entry
that named a candidate skill related to a specialist job skill raised "'list' object has no attribute 'strength'"
and the whole OKF call failed (seen 52 times in the AI log of the concurrent-upload run). Synthetic data only."""
from __future__ import annotations

from okf.engine import match

MED = "Y tế - Dược"


def test_dated_entry_naming_a_related_skill_is_scored_not_crashed():
    payload = {
        "candidate": {
            "skills": [{"name": "Lão khoa", "proficiency": None, "level_source": "CV", "sector": MED, "alias": False}],
            "experience_state": "DATED",
            "experience_entries": [{"start": 2021 * 12, "stop": 2021 * 12 + 18, "text": "Bác sĩ điều trị khoa Lão khoa"}],
            "education_text": "", "certification_text": "", "text": "", "cv_readable": True, "education": [],
        },
        "job": {
            "skills": [{"name": "Khám chữa bệnh", "requirement": "REQUIRED", "min_level": None, "sector": MED}],
            "experience_months": 12, "sector": MED, "field": "", "title": "Bác sĩ nội trú", "text": "",
            "qualifications": None,
        },
        "relations": [{"from": "Lão khoa", "to": "Khám chữa bệnh", "relation": "IMPLIES", "weight": 0.8}],
    }
    out = match(payload)
    experience = next(c for c in out["criteria"] if c["criterion"] == "experience")
    assert experience["total"] == 18
    # The related skill named in the entry is work evidence (partial), not unrelated and not a crash.
    assert experience["entries"][0]["relevance"] != "UNRELATED"
