"""Multi-sector support (ADR-0008): other skills shown from the CV, recommendations limited to the CV's sectors."""
from __future__ import annotations

import asyncio

from app.services.cv_parser import other_skills, parse_cv
from app.services.skill_normalizer import SkillDictionary

DICT = SkillDictionary.from_rows(
    [(1, "Lão khoa"), (2, "Chăm sóc giảm nhẹ"), (3, "Cơ xương khớp"), (4, "Leadership"), (5, "Python")],
    [(3, "bệnh thấp khớp"), (4, "lãnh đạo")],
)

DOCTOR = """Tiến sĩ Phan Lan Anh
Kinh nghiệm làm việc
Bác sĩ | Bệnh viện An Nam
Giám sát các bác sĩ tập sự
Kỹ năng liên quan
Chăm sóc giảm nhẹ và hỗ trợ
Bệnh thấp khớp
Lão khoa
Siêu âm tim, Đo điện tâm đồ
"""


def test_doctor_cv_skills_come_from_the_medical_dictionary():
    parsed, found = parse_cv(DOCTOR, DICT)
    assert set(parsed["skills"]) == {"Chăm sóc giảm nhẹ", "Cơ xương khớp", "Lão khoa"}


def test_other_skills_keeps_unknown_items_as_written():
    parsed, _ = parse_cv(DOCTOR, DICT)
    others = other_skills(parsed["sections"].get("skills"), DICT)
    assert others == ["Siêu âm tim", "Đo điện tâm đồ"]


def test_other_skills_drops_known_lines_duplicates_and_noise():
    text = "Python, python\n- Lãnh đạo nhóm\n• Quản lý kho\nx\n" + "rất nhiều từ " * 6
    assert other_skills(text, DICT) == ["Quản lý kho"]
    assert other_skills(None, DICT) == []


def test_recommend_passes_the_sectors_to_the_job_query(monkeypatch):
    from app.api.routes import employer

    seen = {}

    async def open_job_ids(limit, sectors=None):
        seen["sectors"] = sectors
        return []

    async def cv_context(cv):
        return {"status": "READY", "features": {}, "levels": "x", "parser": "2"}

    monkeypatch.setattr(employer.job_repository, "open_job_ids", open_job_ids)
    async def no_log(*a, **k):
        return None

    monkeypatch.setattr(employer.matching, "cv_context", cv_context)
    monkeypatch.setattr(employer, "log_ai", no_log)
    req = employer.RecommendRequest(cvVersionId="v1", sectors=["Y tế - Dược"])
    out = asyncio.run(employer.recommend(req))
    assert seen["sectors"] == ["Y tế - Dược"] and out["results"] == []


def test_open_job_ids_with_no_sector_returns_nothing(monkeypatch):
    from app.repositories import job_repository

    async def fetch(*_a):
        raise AssertionError("no query when the CV has no sector")

    monkeypatch.setattr(job_repository, "fetch", fetch)
    assert asyncio.run(job_repository.open_job_ids(100, [])) == []
