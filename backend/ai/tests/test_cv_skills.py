"""CV -> skills extraction for real-world (Vietnamese) CVs: these are the skills shown on the student profile."""
import unicodedata

from app.services.cv_parser import heading_of, parse_cv, split_sections
from app.services.skill_normalizer import SkillDictionary, clean

DICT = SkillDictionary.from_rows(
    [(1, "HTML"), (2, "CSS"), (3, "JavaScript"), (4, "React"), (5, "Vue.js"), (6, "Git"), (7, "English"),
     (8, "Teamwork"), (9, "MongoDB"), (10, "Docker"), (11, "SQL"), (12, "SQL Server"), (13, ".NET"),
     (14, "Go"), (15, "Node.js"), (16, "React Native")],
    [(3, "js"), (4, "reactjs"), (5, "vuejs"), (7, "tiếng anh"), (8, "làm việc nhóm"), (14, "golang")],
)

CV = """NGUYỄN VĂN A
Email: a@gmail.com | Go Vap, HCM
MỤC TIÊU NGHỀ NGHIỆP
Trở thành lập trình viên Frontend, sẵn sàng go the extra mile.
KĨ NĂNG
- Ngôn ngữ: HTML, CSS, JS.
- Framework: ReactJS, Vue.js
- Công cụ: Git, SQL Server, .NET
- Tiếng Anh giao tiếp, làm việc nhóm.
DỰ ÁN
Website thương mại (React, MongoDB). Triển khai lên Docker.
HỌC VẤN
Đại học Duy Tân 2022 - 2026
"""
EXPECTED = {"HTML", "CSS", "JavaScript", "React", "Vue.js", "Git", "SQL Server", ".NET", "English", "Teamwork",
            "MongoDB", "Docker"}


def _skills(text: str) -> set[str]:
    parsed, found = parse_cv(text, DICT)
    assert set(parsed["skills"]) == {DICT.names[i] for i in found}
    return set(parsed["skills"])


def test_vietnamese_headings_with_either_spelling():
    assert heading_of("KĨ NĂNG") == "skills"
    assert heading_of("Kỹ năng chuyên môn:") == "skills"
    assert heading_of("1. HỌC VẤN") == "education"
    assert heading_of("Dự án cá nhân") == "projects"
    assert heading_of("Công cụ: Git, Figma") is None  # content line, not a heading
    assert heading_of("- Kỹ năng") is None


def test_cv_skills_are_the_skills_written_in_the_cv():
    assert _skills(CV) == EXPECTED


def test_decomposed_unicode_pdf_text_gives_the_same_result():
    nfd = unicodedata.normalize("NFD", CV)
    assert set(split_sections(nfd)) == set(split_sections(CV))
    assert _skills(nfd) == EXPECTED


def test_header_and_short_keys_in_prose_are_not_skills():
    found = _skills(CV)
    assert "Go" not in found  # "Go Vap" (address) and "go the extra mile" (summary)


def test_longest_match_wins_and_sentence_dots_are_ignored():
    assert set(DICT.find_in_text("React Native, SQL Server.")) == {16, 12}
    assert set(DICT.find_in_text("Dùng Docker. Sau đó Node.js.")) == {10, 15}


def test_clean_keeps_leading_dot_of_dotnet_and_folds_diacritics():
    assert clean(".NET Core.") == ".net core"
    assert clean("Kĩ năng") == "ki nang" and clean("Kỹ năng") == "ky nang"
    assert clean("Tiếng Anh") == "tieng anh"
