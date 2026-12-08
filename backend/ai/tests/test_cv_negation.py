"""PARSER_VERSION 3/4: a skill named only in a negated clause ("chưa biết Java") is not extracted. Synthetic CVs."""
import pytest

from app.services.cv_parser import PARSER_VERSION, parse_cv, without_negated
from app.services.skill_normalizer import SkillDictionary

DICT = SkillDictionary.from_rows(
    [(1, "Java"), (2, "SQL"), (3, "Python"), (4, "Kotlin"), (5, "Android"), (6, "Excel"), (7, "Swift")], [])


def _skills(text: str) -> set[str]:
    parsed, _ = parse_cv(text, DICT)
    return set(parsed["skills"])


def test_parser_version_is_4():
    assert PARSER_VERSION == "4"


@pytest.mark.parametrize("line", [
    "Chưa biết Java và SQL", "chua biet Java va SQL", "Chưa từng dùng Java, chưa sử dụng SQL",
    "Không thành thạo Java; chưa dùng SQL", "No experience with Java or SQL", "Without Java, never used SQL",
])
def test_negated_clause_is_removed(line):
    folded = without_negated(line)
    assert "java" not in folded and "sql" not in folded


@pytest.mark.parametrize("line, kept", [
    ("Chưa biết Java nhưng thành thạo Python", "python"),     # contrast word ends the negated clause
    ("I don't know Swift, however I use Kotlin daily", "kotlin"),
    ("Không chỉ Android mà còn Kotlin", "android"),           # "không chỉ" = not only: emphasis, not negation
    ("Chưa có Java. Dùng Excel hằng ngày", "excel"),           # sentence end ends the clause
])
def test_affirmed_part_is_kept(line, kept):
    assert kept in without_negated(line)


def test_negated_skills_not_extracted_from_a_cv():
    cv = """NGUYỄN VĂN B
KỸ NĂNG
- Python, Excel
- Chưa biết Java và SQL, đang tự học
- Không chỉ Android mà còn Kotlin
"""
    found = _skills(cv)
    assert {"Python", "Excel", "Android", "Kotlin"} <= found
    assert not {"Java", "SQL"} & found
