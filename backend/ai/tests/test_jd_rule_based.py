from app.services.jd_rule_based import suggest
from app.services.skill_normalizer import SkillDictionary


def test_dictionary_scan_marks_preferred_lines_and_never_needs_an_llm():
    d = SkillDictionary.from_rows([(1, "Node.js"), (2, "SQL"), (3, "Docker"), (4, "IELTS"), (5, "Git")],
                                  [(1, "nodejs"), (1, "node js")])
    out = suggest(d, "Lập trình viên Backend Node.js", "Viết API REST với Node.js, truy vấn SQL.",
                  "Có ít nhất 6 tháng kinh nghiệm SQL\nBiết Docker là lợi thế\nDùng Git hằng ngày")
    by = {s["name"]: s["requirement"] for s in out}
    assert by == {"Node.js": "REQUIRED", "SQL": "REQUIRED", "Docker": "PREFERRED", "Git": "REQUIRED"}
    assert all(s["reason"] for s in out)


def test_required_anywhere_wins_over_preferred():
    d = SkillDictionary.from_rows([(3, "Docker")], [])
    out = suggest(d, "", "Docker là lợi thế", "Bắt buộc dùng Docker")
    assert out[0]["requirement"] == "REQUIRED"
