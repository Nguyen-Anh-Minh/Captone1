"""okf-2.2 bonus: evidence beyond the scored requirements adds at most BONUS_CAP; absent evidence never subtracts."""
from okf import engine as e

JOB = {"title": "Thực tập sinh Frontend ReactJS", "sector": "Công nghệ thông tin", "field": "Công nghệ thông tin",
       "text": "Ưu tiên có TOEIC hoặc IELTS.", "experience_months": 0,
       "skills": [{"name": "ReactJS", "requirement": "REQUIRED", "sector": "Công nghệ thông tin"},
                  {"name": "JavaScript", "requirement": "REQUIRED", "sector": "Công nghệ thông tin"}],
       "qualifications": []}
BASE = {"skills": [{"name": "ReactJS", "level_source": "CV", "sector": "Công nghệ thông tin"},
                   {"name": "JavaScript", "level_source": "CV", "sector": "Công nghệ thông tin"}],
        "experience_state": "UNKNOWN", "text": "ReactJS JavaScript"}


def run(cand=None, job=None):
    return e.match({"candidate": {**BASE, **(cand or {})}, "job": {**JOB, **(job or {})}})


def test_no_extra_evidence_no_bonus_and_no_penalty():
    out = run()
    assert out["bonus"]["points"] == 0 and out["score"] == out["base_score"]
    assert e.VERSION == "okf-2.3.0"


def test_projects_certificates_and_internship_add_points_with_reasons():
    out = run({"projects_text": "Website bán hàng dùng ReactJS và JavaScript",
               "certification_text": "IELTS 6.5\nMOS Excel",
               "experience_state": "DATED",
               "experience_entries": [{"start": 24300, "stop": 24303,
                                       "text": "Thực tập sinh Frontend ReactJS: xây giao diện bằng ReactJS, JavaScript"}]})
    kinds = {i["kind"]: i for i in out["bonus"]["items"]}
    assert set(kinds) == {"experience", "projects", "certificate"}
    assert kinds["experience"]["points"] == e.BONUS_POINTS["experience_direct"] and "thực tập" in kinds["experience"]["reason"]
    certs = [i for i in out["bonus"]["items"] if i["kind"] == "certificate"]
    assert [c["reason"].split(" ")[2].rstrip(",") for c in certs] == ["IELTS", "MOS"]
    assert certs[0]["points"] == e.BONUS_POINTS["certificate_asked"]          # the job mentions IELTS
    assert certs[1]["points"] == e.BONUS_POINTS["certificate_other"]          # MOS is not asked: smaller
    assert out["bonus"]["points"] == e.BONUS_CAP                              # 4 + 3 + 3 + 1 = 11 -> capped at 10
    assert abs(out["score"] - min(1.0, out["base_score"] + e.BONUS_CAP)) < 1e-4
    assert any(f["type"] == "bonus" and f["label"].startswith("+") for f in out["factors"])


def test_negated_certificate_and_structured_requirement_are_not_bonus():
    out = run({"certification_text": "Chưa có chứng chỉ IELTS"})
    assert out["bonus"]["points"] == 0
    structured = run({"certification_text": "IELTS 7.0"},
                     {"qualifications": [{"kind": "CERTIFICATION", "name": "IELTS", "requirement": "PREFERRED"}]})
    assert structured["bonus"]["points"] == 0                                  # already scored by the criterion


def test_experience_already_scored_by_the_job_is_not_added_again():
    out = run({"experience_state": "DATED",
               "experience_entries": [{"start": 24300, "stop": 24312, "text": "Frontend developer ReactJS JavaScript"}]},
              {"experience_months": 6})
    assert all(i["kind"] != "experience" for i in out["bonus"]["items"])
