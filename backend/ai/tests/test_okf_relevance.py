"""okf-2.1: relevance of one work entry to the job (engine.relevance / months_by_relevance), per sector, with negation.
Synthetic data only. Thresholds are heuristics (RELEVANCE_RULES, SCORING_METHODOLOGY.md §3a); these tests pin the
behaviour so a change of rule shows up as a failing test."""
from __future__ import annotations

import ast
from pathlib import Path

import pytest

from okf import engine
from okf.engine import (DIRECT_RELEVANCE, PARTIAL_RELEVANCE, UNKNOWN_RELEVANCE, UNRELATED, Ontology,
                        months_by_relevance, relevance)

IT, MED, ACC, MKT, SALES = ("Công nghệ thông tin", "Y tế - Dược", "Kế toán - Tài chính", "Marketing - Truyền thông",
                            "Kinh doanh - Bán hàng")
ONTO = Ontology([{"from": "Android", "to": "iOS", "relation": "SIMILAR", "weight": 0.4},
                 {"from": "Kotlin", "to": "Swift", "relation": "SIMILAR", "weight": 0.4},
                 {"from": "Kotlin", "to": "Android", "relation": "PREREQUISITE", "weight": 0.35},
                 {"from": "Lão khoa", "to": "Khám chữa bệnh", "relation": "IMPLIES", "weight": 0.8}])


def job(title, sector, *skills, preferred=()):
    return {"title": title, "sector": sector,
            "skills": [{"name": n, "sector": sector, "requirement": "REQUIRED"} for n in skills]
                      + [{"name": n, "sector": sector, "requirement": "PREFERRED"} for n in preferred]}


def label(text, j, cand=()):
    return relevance(text, j, ONTO, [{"name": n} for n in cand])[0]


ANDROID = job("Android Developer", IT, "Android", "Kotlin")
IOS = job("iOS Developer", IT, "iOS", "Swift")
BACKEND = job("Backend Developer", IT, "Node.js", "MySQL", "REST API")
DOCTOR = job("Bác sĩ đa khoa", MED, "Khám chữa bệnh", "Lão khoa")
ACCOUNTANT = job("Kế toán thuế", ACC, "Kế toán thuế", "Báo cáo tài chính")
MARKETING = job("Digital Marketing", MKT, "SEO", "Google Ads", "Content Marketing")
SALES_JOB = job("Nhân viên kinh doanh", SALES, "Tư vấn bán hàng", "Chăm sóc khách hàng")


@pytest.mark.parametrize("text, j, expected", [
    ("Android Developer tại công ty A: xây dựng ứng dụng Android bằng Kotlin", ANDROID, DIRECT_RELEVANCE),
    ("Backend Developer: viết REST API bằng Node.js, thiết kế MySQL", BACKEND, DIRECT_RELEVANCE),
    ("Bác sĩ đa khoa tại bệnh viện X, khám chữa bệnh nội trú", DOCTOR, DIRECT_RELEVANCE),
    ("Kế toán thuế: lập tờ khai, quyết toán, Kế toán thuế doanh nghiệp", ACCOUNTANT, DIRECT_RELEVANCE),
    ("Digital Marketing executive: chạy Google Ads, tối ưu SEO cho website", MARKETING, DIRECT_RELEVANCE),
    ("Nhân viên kinh doanh: tư vấn bán hàng, chăm sóc khách hàng doanh nghiệp", SALES_JOB, DIRECT_RELEVANCE),
])
def test_direct_relevance_per_sector(text, j, expected):
    assert label(text, j) == expected


def test_android_is_not_ios():
    """Android work is transferable (SIMILAR 0.4) to an iOS job, never direct."""
    assert label("Android Developer: ứng dụng Android, Kotlin, Jetpack", IOS, cand=["Android", "Kotlin"]) == PARTIAL_RELEVANCE
    assert label("Android Developer: ứng dụng Android, Kotlin, Jetpack", IOS) != DIRECT_RELEVANCE


def test_prerequisite_edge_is_not_work_evidence():
    j = job("Mobile Developer", IT, "Android")
    # Kotlin -> Android is PREREQUISITE only: knowing a prerequisite is not evidence of having done the work.
    assert label("Lập trình viên phần mềm nội bộ dùng Kotlin cho công cụ dòng lệnh", j, cand=["Kotlin"]) == UNRELATED


@pytest.mark.parametrize("text, j", [
    ("Phục vụ nhà hàng, thu ngân ca tối, sắp xếp kho hàng", BACKEND),
    ("Gia sư toán cấp hai cho học sinh tại nhà", DOCTOR),
    ("Lễ tân khách sạn, đặt phòng và đón tiếp khách quốc tế", ACCOUNTANT),
])
def test_unrelated_work(text, j):
    assert label(text, j) == UNRELATED


def test_too_short_is_unknown_not_unrelated():
    assert label("Công ty B", BACKEND) == UNKNOWN_RELEVANCE


@pytest.mark.parametrize("text", [
    "Thực tập văn phòng, chưa có kinh nghiệm Kotlin hay Android",
    "Office assistant, no experience with Android or Kotlin",
    "Hỗ trợ hành chính; chua biet Android, chua dung Kotlin",
])
def test_negated_skills_are_not_signals(text):
    assert label(text, ANDROID) in (UNRELATED, UNKNOWN_RELEVANCE)


def test_contrast_word_ends_the_negated_clause():
    assert label("Chưa có kinh nghiệm Swift nhưng đã làm Android Developer với Android và Kotlin 1 năm", ANDROID) \
        == DIRECT_RELEVANCE


def test_not_only_is_not_a_negation():
    assert label("Android Developer: không chỉ Android mà còn Kotlin Multiplatform", ANDROID) == DIRECT_RELEVANCE


def test_unknown_classification_never_becomes_direct():
    j = {"title": "Android Developer", "sector": "", "skills": [{"name": "Android", "requirement": "REQUIRED"}]}
    assert label("Android Developer tại công ty A, Android", j) == PARTIAL_RELEVANCE


def test_overlapping_months_counted_once_under_best_label():
    entries = [{"start": 0, "stop": 12}, {"start": 6, "stop": 18}, {"start": 30, "stop": 36}]
    months = months_by_relevance(entries, [PARTIAL_RELEVANCE, DIRECT_RELEVANCE, UNRELATED])
    assert months == {DIRECT_RELEVANCE: 12, PARTIAL_RELEVANCE: 6, UNKNOWN_RELEVANCE: 0, UNRELATED: 6}


def test_relevance_rules_are_reported_in_method():
    out = engine.match({"candidate": {"skills": [], "experience_state": "UNKNOWN", "experience_entries": [],
                                      "education_text": "", "certification_text": "", "text": "",
                                      "cv_readable": True, "education": []},
                        "job": {"skills": [], "experience_months": 0, "sector": "", "field": "", "title": "",
                                "text": "", "qualifications": None},
                        "relations": []})
    assert out["method"]["relevanceRules"] == engine.RELEVANCE_RULES


def _constants(path: Path) -> dict[str, str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return {t.id: ast.literal_eval(node.value) for node in tree.body if isinstance(node, ast.Assign)
            for t in node.targets if isinstance(t, ast.Name) and t.id in ("_NEGATION_CUES", "_CLAUSE_STOPS")}


def test_parser_and_engine_share_one_negation_rule():
    """The parser drops negated skills, OKF drops negated evidence: both must read the same sentences the same way."""
    root = Path(__file__).resolve().parents[1]
    parser = _constants(root / "app" / "services" / "cv_parser.py")
    eng = _constants(root / "okf" / "engine.py")
    assert parser and parser == eng
    assert engine.NEGATED_CLAUSE.pattern.startswith(r"\b(?:")
