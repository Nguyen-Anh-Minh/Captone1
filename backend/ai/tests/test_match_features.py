"""Candidate features for OKF (app/services/match_features.py): experience states, alias by dictionary, no raw CV data.
Synthetic CVs only."""
from __future__ import annotations

import json

from app.core.pii import mask_sections
from app.services.cv_parser import parse_cv, split_sections
from app.services.match_features import alias_used, candidate_features, experience_state
from app.services.skill_normalizer import SkillDictionary
from okf.engine import match

DICT = SkillDictionary.from_rows([(1, "JavaScript"), (2, "Lão khoa"), (3, "Kế toán thuế")], [(1, "JS"), (1, "ECMAScript")])
NAME = "Trần Thị Bích Ngọc"
RAW = {
    "header": f"{NAME}\nngoc.tran@example.com | 0912 345 678",
    "summary": "Kế toán viên, mục tiêu phát triển chuyên môn thuế",
    "experience": "Kế toán thuế - Công ty TNHH ABC\n03/2021 - 08/2023\n- Lập tờ khai thuế, liên hệ ngoc.tran@example.com",
    "education": "Cử nhân Kế toán - Đại học Kinh tế Đà Nẵng 2016 - 2020",
    "certifications": "Chứng chỉ Kế toán trưởng",
    "personal": "Ngày sinh: 01/02/1998\nĐịa chỉ: 12 Lê Lợi, Hải Châu",
}


def features(masked, parsed=None, skills=None):
    return candidate_features(masked, "", parsed or {"structure": {"sections_found": sorted(masked)}}, skills or [], DICT)


# ---------------------------------------------------------------- experience: four distinct states

def test_dated_experience():
    f = features(mask_sections(RAW, NAME))
    assert f["experience_state"] == "DATED" and f["experience_entries"][0]["stop"] - f["experience_entries"][0]["start"] == 29


def test_candidate_states_no_experience():
    f = features({"summary": "Sinh viên mới tốt nghiệp, chưa có kinh nghiệm làm việc", "education": "Cử nhân"})
    assert f["experience_state"] == "NONE_DECLARED"


def test_missing_experience_section_is_unknown_not_zero():
    f = features({"education": "Cử nhân Kế toán", "skills": "Excel"})
    assert f["experience_state"] == "UNKNOWN"
    e = next(c for c in match({"candidate": f, "job": {"skills": [], "experience_months": 12}})["criteria"]
             if c["criterion"] == "experience")
    assert e["status"] == "UNKNOWN" and e["nodata"] and e["high"] == 1.0


def test_experience_without_readable_dates():
    assert experience_state({"experience": "Kế toán tại công ty ABC, nhiều năm"}, []) == "UNDATED"


# ---------------------------------------------------------------- parser failures are not evidence

def test_unrecognised_headings_make_the_cv_unreadable_not_incompetent():
    text = "Trần Thị B\nHÀNH TRÌNH NGHỀ NGHIỆP\nKế toán thuế 2019 - 2023\nTRƯỜNG LỚP\nĐại học Kinh tế"
    parsed, _ = parse_cv(text, DICT)
    assert parsed["structure"]["sections_found"] == []
    f = candidate_features(mask_sections(parsed["sections"], None), "masked fallback", parsed, [], DICT)
    assert f["cv_readable"] is False and f["experience_state"] == "UNKNOWN"
    out = match({"candidate": f, "job": {"skills": [{"name": "Kế toán thuế", "requirement": "REQUIRED"}],
                                         "experience_months": 12}})
    assert out["eligibility"] == "INSUFFICIENT_DATA" and out["data_sufficiency"] == "INSUFFICIENT"
    assert all(c["status"] != "NOT_SATISFIED" for c in out["criteria"])


def test_multi_column_cv_sections_reach_matching():
    from app.services.cv_parser import COLUMN_BREAK
    text = "\n".join(["KINH NGHIỆM LÀM VIỆC", "Kế toán thuế công ty A", "01/2020 - 01/2022", COLUMN_BREAK,
                      "KỸ NĂNG", "Kế toán thuế", "HỌC VẤN", "Cử nhân Kế toán"])
    parsed, found = parse_cv(text, DICT)
    f = candidate_features(mask_sections(parsed["sections"], None), "", parsed, [], DICT)
    assert f["cv_readable"] and f["experience_state"] == "DATED" and "Cử nhân" in f["education_text"]
    assert 3 in found


def test_old_cv_without_structure_info_still_uses_its_masked_sections():
    old = {"experience_months": 24}  # parsed before PARSER_VERSION 2: no "structure", no "parser"
    f = candidate_features(mask_sections(RAW, NAME), "", old, [], DICT)
    assert f["cv_readable"] and f["experience_state"] == "DATED"
    header_only = candidate_features({}, "masked text", {"experience_months": 0}, [], DICT)
    assert header_only["cv_readable"] is False and header_only["text"] == "masked text"


# ---------------------------------------------------------------- alias from the dictionary only

def test_alias_is_decided_by_the_skill_dictionary():
    assert alias_used("JavaScript", "Ngôn ngữ: JS, HTML", DICT) is True
    assert alias_used("JavaScript", "JavaScript (ES6)", DICT) is False
    assert alias_used("JavaScript", "Javascripts và web", DICT) is False      # not a registered alias
    assert alias_used("Kế toán thuế", None, DICT) is False
    assert alias_used("Unknown skill", "Unknown skill", DICT) is False


# ---------------------------------------------------------------- no raw CV data leaves

def test_features_never_carry_raw_pii_or_the_skill_evidence_line():
    skills = [{"name": "Kế toán thuế", "proficiency": None, "level_source": "CV", "sector": "Kế toán - Tài chính",
               "evidence": f"Kế toán thuế - liên hệ {NAME} 0912 345 678"}]
    f = candidate_features(mask_sections(RAW, NAME), "", {"structure": {"sections_found": ["experience"]}}, skills, DICT)
    dumped = json.dumps(f, ensure_ascii=False)
    for secret in (NAME, "ngoc.tran@example.com", "0912 345 678", "01/02/1998", "12 Lê Lợi"):
        assert secret not in dumped
    assert "evidence" not in f["skills"][0] and f["education"] == []
    # the professional facts stay
    assert "Đại học Kinh tế Đà Nẵng" in f["education_text"] and "Công ty TNHH ABC" in f["text"]
    out = json.dumps(match({"candidate": f, "job": {"skills": [{"name": "Kế toán thuế", "requirement": "REQUIRED"}],
                                                   "experience_months": 12, "title": "Kế toán thuế"}}), ensure_ascii=False)
    assert "Lập tờ khai" not in out  # the explanation names criteria and requirements, it does not echo CV text
