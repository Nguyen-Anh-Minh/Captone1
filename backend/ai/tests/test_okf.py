"""OKF engine (backend/ai/okf): ontology evidence, levels, penalties, determinism, and the evaluation metrics."""
from __future__ import annotations

import asyncio

import pytest

from app.adapters.okf.adapter import OkfAdapter
from okf.engine import VERSION, level_fit, match
from okf.eval.__main__ import evaluate
from okf.eval.metrics import precision_at_k, spearman

RELATIONS = [
    {"from": "Next.js", "to": "React", "relation": "IMPLIES", "weight": 0.85},
    {"from": "React", "to": "JavaScript", "relation": "IMPLIES", "weight": 0.75},
    {"from": "MySQL", "to": "PostgreSQL", "relation": "SIMILAR", "weight": 0.7},
    {"from": "JavaScript", "to": "React", "relation": "PREREQUISITE", "weight": 0.3},
]


def payload(cv_skills, job_skills, relations=RELATIONS, exp=(0, 0)):
    # okf-2 contract: experience is given as read periods (DATED) or as the CV stating none (NONE_DECLARED).
    entries = [{"start": 2020 * 12, "stop": 2020 * 12 + exp[0], "text": "React developer"}] if exp[0] else []
    return {
        "candidate": {"skills": [{"name": n, "proficiency": lv, "level_source": src} for n, lv, src in cv_skills],
                      "experience_months": exp[0], "education": [], "text": "công nghệ thông tin",
                      "experience_state": "DATED" if exp[0] else "NONE_DECLARED", "experience_entries": entries},
        "job": {"skills": [{"name": n, "requirement": r, "min_level": m} for n, r, m in job_skills],
                "experience_months": exp[1], "field": "Công nghệ thông tin", "text": ""},
        "relations": relations,
    }


REACT_JOB = [("React", "REQUIRED", 2), ("JavaScript", "REQUIRED", 2)]


def factor(out, skill):
    return next(f for f in out["factors"] if f.get("skill") == skill)


def test_direct_assessed_match_scores_full_with_high_confidence():
    # okf-2: the skills criterion is full; the overall score is not 1.0 here because this fixture gives no evidence
    # for the domain criterion (no skill sectors, no education), which okf-2 treats as [0, 1], not as a pass.
    out = match(payload([("React", 3, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB))
    skills = next(c for c in out["criteria"] if c["criterion"] == "skills")
    assert skills["low"] == skills["high"] == 1.0 and skills["status"] == "SATISFIED"
    assert out["score_high"] == 1.0 and out["confidence"] == 1.0 and out["eligibility"] == "REQUIREMENTS_MET"
    assert out["matched_skills"] == ["React", "JavaScript"] and out["version"] == VERSION


def test_ontology_gives_credit_through_one_and_two_implies_hops():
    out = match(payload([("Next.js", 3, "ASSESSED")], REACT_JOB))
    assert factor(out, "React")["path"] == "IMPLIES" and factor(out, "React")["via"] == "Next.js"
    assert factor(out, "JavaScript")["path"] == "IMPLIES×2"
    assert 0.5 < out["score"] < 1.0


def test_without_the_ontology_the_same_cv_misses_everything():
    assert match(payload([("Next.js", 3, "ASSESSED")], REACT_JOB, relations=[]))["missing_skills"] == ["React", "JavaScript"]


def test_similar_is_read_both_ways():
    out = match(payload([("PostgreSQL", 3, "DECLARED")], [("MySQL", "REQUIRED", 2)]))
    assert factor(out, "MySQL")["path"] == "SIMILAR"


def test_assessed_level_zero_is_not_treated_as_unknown():
    out = match(payload([("React", 0, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB))
    assert factor(out, "React")["value"] == 0.0 and "React" in out["missing_skills"]


def test_verified_level_beats_cv_only_presence():
    verified = match(payload([("React", 3, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB))
    cv_only = match(payload([("React", None, "CV"), ("JavaScript", None, "CV")], REACT_JOB))
    assert cv_only["confidence"] < verified["confidence"]


def test_missing_required_skill_cannot_be_bought_back_with_extras():
    job = [("React", "REQUIRED", 2), ("Docker", "REQUIRED", 2)] + [(f"Extra{i}", "PREFERRED", 1) for i in range(6)]
    cv = [("React", 3, "ASSESSED")] + [(f"Extra{i}", 3, "ASSESSED") for i in range(6)]
    out = match(payload(cv, job))
    # okf-2 reports the missing hard requirement as eligibility instead of subtracting penalty points.
    assert out["eligibility"] != "REQUIREMENTS_MET" and "Docker" in out["missing_skills"]
    assert any("Docker" in r for r in out["eligibility_reasons"])
    assert out["score"] < match(payload([("React", 3, "ASSESSED"), ("Docker", 2, "ASSESSED")], job[:2]))["score"]


def test_experience_shortfall_lowers_the_score():
    full = match(payload([("React", 3, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB, exp=(12, 12)))
    short = match(payload([("React", 3, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB, exp=(0, 12)))
    assert short["score"] < full["score"]


def test_deterministic_and_bounded():
    p = payload([("Next.js", 2, "DECLARED"), ("MySQL", None, "CV")], REACT_JOB + [("PostgreSQL", "PREFERRED", None)])
    assert match(p) == match(p)
    assert 0.0 <= match(p)["score"] <= 1.0


@pytest.mark.parametrize("level, need, expected", [(3, 2, 1.0), (2, 2, 1.0), (0, 2, 0.0)])
def test_level_fit(level, need, expected):
    assert level_fit(level, need) == expected


def test_level_fit_drops_faster_than_linear():
    assert level_fit(1, 2) < 0.5


def test_adapter_runs_the_team_okf_in_python_mode_and_reports_its_version():
    adapter = OkfAdapter(mode="python")
    assert adapter.version == VERSION
    data = OkfAdapter.build_input(
        {"skills": [{"name": "Next.js", "proficiency": 3, "level_source": "ASSESSED"}], "text": ""},
        {"skills": [{"name": "React", "requirement": "REQUIRED", "min_level": 2}]},
        RELATIONS,
    )
    out = asyncio.run(adapter.match(data))
    assert out.version == VERSION and out.confidence is not None and OkfAdapter.display_score(out) > 50


def test_spearman_and_precision():
    assert spearman([1, 2, 3, 4], [10, 20, 30, 40]) == pytest.approx(1.0)
    assert spearman([1, 2, 3, 4], [4, 3, 2, 1]) == pytest.approx(-1.0)
    assert spearman([1, 1, 1], [1, 2, 3]) is None
    rows = [{"pair_id": "a", "job_id": "j", "model": 0.9, "human": 5}, {"pair_id": "b", "job_id": "j", "model": 0.8, "human": 2},
            {"pair_id": "c", "job_id": "j", "model": 0.1, "human": 5}]
    assert precision_at_k(rows, k=2) == 0.5


def test_evaluation_beats_the_overlap_baseline_on_the_sample():
    import csv
    import json
    from pathlib import Path
    base = Path(__file__).resolve().parents[1] / "okf" / "eval" / "sample"
    labels = list(csv.DictReader(open(base / "labels.csv", encoding="utf-8")))
    pairs = {(d := json.loads(line))["pair_id"]: d["input"] for line in open(base / "pairs.jsonl", encoding="utf-8")}
    report = evaluate(labels, pairs, "all")
    assert report["pairs"] == 8
    assert report["okf"]["spearman"] > report["baseline"]["spearman"]


def test_unreviewed_ai_bank_counts_less_than_a_verified_level():
    from app.repositories.cv_repository import with_level
    assert with_level({"name": "React", "assessed": "3:U", "declared": None})["level_source"] == "ASSESSED_UNREVIEWED"
    assert with_level({"name": "React", "assessed": "3:R", "declared": 5})["level_source"] == "ASSESSED"
    assert with_level({"name": "React", "assessed": "0:R", "declared": 4}) == {"name": "React", "proficiency": 0,
                                                                              "level_source": "ASSESSED"}
    verified = match(payload([("React", 3, "ASSESSED"), ("JavaScript", 3, "ASSESSED")], REACT_JOB))
    unreviewed = match(payload([("React", 3, "ASSESSED_UNREVIEWED"), ("JavaScript", 3, "ASSESSED_UNREVIEWED")], REACT_JOB))
    assert unreviewed["score"] == verified["score"] and unreviewed["confidence"] < verified["confidence"]
