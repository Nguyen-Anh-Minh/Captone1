"""okf-2.x (2.0 criteria, 2.1 relevance + negated credentials): one test per criterion and principle (okf/engine.py docstring), plus the real 48% case.
Synthetic data only. Expected numbers are recomputed here from the documented weights, so a change of formula
shows up as a failing test instead of a silently different score."""
from __future__ import annotations

import pytest

from okf import engine, legacy_v1
from okf.engine import match

MED = "Y tế - Dược"
REL = [{"from": "Lão khoa", "to": "Khám chữa bệnh", "relation": "IMPLIES", "weight": 0.8},
       {"from": "Lão khoa", "to": "Nội khoa", "relation": "SIMILAR", "weight": 0.5},
       {"from": "Kotlin", "to": "Swift", "relation": "SIMILAR", "weight": 0.4},
       {"from": "Android", "to": "iOS", "relation": "SIMILAR", "weight": 0.4},
       {"from": "Kotlin", "to": "Android", "relation": "PREREQUISITE", "weight": 0.35}]


def skill(name, level=None, source="CV", sector=None, alias=False):
    return {"name": name, "proficiency": level, "level_source": source, "sector": sector, "alias": alias}


def entry(start_year, months, text):
    start = start_year * 12
    return {"start": start, "stop": start + months, "text": text}


def payload(skills, job_skills, *, state="UNKNOWN", entries=(), education="", certs="", text="", readable=True,
            need=0, sector="", field="", title="", job_text="", quals=None):
    return {
        "candidate": {"skills": skills, "experience_state": state, "experience_entries": list(entries),
                      "education_text": education, "certification_text": certs, "text": text,
                      "cv_readable": readable, "education": []},
        # (name, requirement, min_level[, sector]): the sector makes the skill SPECIALIST / CROSS_SECTOR for experience
        # relevance (engine.skill_class); without it the classification is unknown, as in an input with no sector data.
        "job": {"skills": [{"name": js[0], "requirement": js[1], "min_level": js[2], **({"sector": js[3]} if len(js) > 3 else {})}
                           for js in job_skills],
                "experience_months": need, "sector": sector, "field": field, "title": title, "text": job_text,
                "qualifications": quals},
        "relations": REL,
    }


def crit(out, name):
    return next(c for c in out["criteria"] if c["criterion"] == name)


def req(out, name):
    return next(i for i in crit(out, "skills")["items"] if i["skill"] == name)


DOCTOR_JOB = [("Leadership", "PREFERRED", 2), ("Cơ xương khớp", "PREFERRED", 2), ("Hồ sơ bệnh án điện tử", "PREFERRED", 2),
              ("Khám chữa bệnh", "REQUIRED", 3), ("Lão khoa", "REQUIRED", 3), ("Chăm sóc giảm nhẹ", "REQUIRED", 2)]
# Same job with the dictionary sectors of its skills (Leadership is cross-sector: no sector).
DOCTOR_JOB_SECTORED = [(n, r, m, None if n == "Leadership" else MED) for n, r, m in DOCTOR_JOB]
DOCTOR_SKILLS = [skill("Leadership"), skill("Lão khoa", sector=MED), skill("Chăm sóc giảm nhẹ", sector=MED),
                 skill("Cơ xương khớp", sector=MED), skill("Hồ sơ bệnh án điện tử", sector=MED),
                 skill("Tiêm chủng", sector=MED)]


# ---------------------------------------------------------------- the reported 48% case

def legacy_doctor_payload():
    """The stored okf-1.1 input of the reported case (match_results, CV version 1ebe958b…): six CV-only skills,
    0 experience months (the two-column CV was read as a header only), no field words found in the text."""
    return {"candidate": {"skills": [{"name": s["name"], "proficiency": None, "level_source": "CV"} for s in DOCTOR_SKILLS],
                          "experience_months": 0, "education": [], "text": ""},
            "job": {"skills": [{"name": n, "requirement": r, "min_level": m} for n, r, m in DOCTOR_JOB],
                    "experience_months": 12, "field": MED, "text": ""},
            "relations": REL}


def test_legacy_reproduces_48_percent_and_its_breakdown():
    out = legacy_v1.match(legacy_doctor_payload())
    # skills: REQUIRED 1.0 x3, PREFERRED 0.4 x3 = 4.2; CV-only skills assumed level 2:
    # Leadership .4x1 + Khám chữa bệnh 1x(.8 x max(.2,(1/3)^1.5)=.16) + Lão khoa 1x(2/3)^1.5=.5443 + CSGN 1 + .4 + .4
    skills = (0.4 * 1 + 0.16 + 0.5443 + 1.0 + 0.4 + 0.4) / 4.2
    expected = 0.8 * skills + 0.1 * 0.0 + 0.1 * 0.5 - 0.12   # experience 0/12, field 0.5, penalty 1 missing required
    assert out["score"] == pytest.approx(expected, abs=1e-4) and round(out["score"] * 100) == 48
    assert "Khám chữa bệnh" in out["missing_skills"] and len(out["matched_skills"]) == 5


def test_v2_explains_the_same_case_on_the_same_stored_data():
    """Same evidence as the stored case (no structure read): experience is unknown, not 0, and the result says the
    data is insufficient instead of presenting 48% as a fact."""
    p = payload(DOCTOR_SKILLS, DOCTOR_JOB, readable=False, need=12, sector=MED, field=MED, title="Bác sĩ Lão khoa")
    out = match(p)
    exp = crit(out, "experience")
    assert exp["status"] == "UNKNOWN" and exp["nodata"] and (exp["low"], exp["high"]) == (0.0, 1.0)
    assert out["eligibility"] == "INSUFFICIENT_DATA"
    assert out["score_low"] <= out["score"] <= out["score_high"]
    assert req(out, "Lão khoa")["status"] == "VERIFICATION_REQUIRED"      # present, level never assumed
    assert req(out, "Khám chữa bệnh")["matchType"] == "RELATED_SKILL"


def test_v2_doctor_cv_read_with_columns_breakdown_is_reproducible():
    # Experience relevance needs sector data (2026-11 RELEVANCE_RULES: title + a SPECIALIST skill named): the job's skills
    # carry their dictionary sectors, as the AI read contract provides them in production.
    p = payload(DOCTOR_SKILLS, DOCTOR_JOB_SECTORED, state="DATED", need=12, sector=MED, field=MED, title="Bác sĩ Lão khoa",
                entries=[entry(2022, 41, "Bác sĩ điều trị khoa Lão khoa\nKhám chữa bệnh người cao tuổi")],
                education="Đại học Y Dược - Bác sĩ đa khoa", job_text="Có chứng chỉ hành nghề khám chữa bệnh", quals=[])
    out = match(p)
    # skills: presence .5 each (Khám chữa bệnh .5x.8 via IMPLIES); level unknown -> up to +.5 (x.8 for the relation)
    s_low = (0.4 * 0.5 + 0.4 + 0.5 + 0.5 + 0.4 * 0.5 * 2) / 4.2
    s_high = (0.4 + 0.8 + 1 + 1 + 0.4 + 0.4) / 4.2
    w = {"skills": 0.40 / 0.75, "experience": 0.25 / 0.75, "domain": 0.10 / 0.75}  # education, certification N/A
    assert crit(out, "skills")["low"] == pytest.approx(s_low, abs=1e-4)
    assert crit(out, "experience")["low"] == 1.0 and crit(out, "domain")["low"] == 1.0
    assert out["score_low"] == pytest.approx(w["skills"] * s_low + w["experience"] + w["domain"], abs=1e-3)
    assert out["score_high"] == pytest.approx(w["skills"] * s_high + w["experience"] + w["domain"], abs=1e-3)
    assert out["score"] == pytest.approx(w["skills"] * (s_low + s_high) / 2 + w["experience"] + w["domain"], abs=1e-3)
    assert sum(c["contribution"] for c in out["criteria"]) == pytest.approx(out["score"], abs=2e-3)
    assert out["evidence_coverage"] == pytest.approx(w["skills"] * 0.5 + w["experience"] + w["domain"], abs=1e-3)
    assert out["eligibility"] == "VERIFICATION_REQUIRED"
    assert any("chứng chỉ" in r for r in out["eligibility_reasons"])      # unstructured licence never assumed
    assert crit(out, "certification")["scored"] is False and out["limitations"]


# ---------------------------------------------------------------- aggregation

def test_one_criterion_at_100_with_everything_else_missing_is_not_100():
    p = payload([skill("React", 3, "ASSESSED"), skill("JavaScript", 3, "ASSESSED")],
                [("React", "REQUIRED", 2), ("JavaScript", "REQUIRED", 2)], need=12, field="Công nghệ thông tin")
    out = match(p)
    w_s, w_e, w_d = 0.40 / 0.75, 0.25 / 0.75, 0.10 / 0.75
    assert crit(out, "skills")["low"] == 1.0
    assert out["score_low"] == pytest.approx(w_s, abs=1e-3) and out["score_high"] == pytest.approx(1.0, abs=1e-3)
    # okf-2.3: experience and domain have no data at all -> they earn 0 (the range still shows up to 1.0).
    assert out["score"] == pytest.approx(w_s, abs=1e-3) and out["score"] < 1.0
    assert out["observed_score"] == 1.0                                   # information only
    assert out["evidence_coverage"] == pytest.approx(w_s, abs=1e-3) and out["data_sufficiency"] == "LIMITED"
    assert out["eligibility"] == "INSUFFICIENT_DATA"


def test_not_applicable_criteria_leave_the_denominator_but_missing_data_does_not():
    base = [skill("React", 3, "ASSESSED")]
    no_exp = match(payload(base, [("React", "REQUIRED", 2)], need=0))
    unknown_exp = match(payload(base, [("React", "REQUIRED", 2)], need=12))
    assert crit(no_exp, "experience")["status"] == "NOT_APPLICABLE"
    assert no_exp["score"] > unknown_exp["score"]                       # unknown is [0,1], not dropped


@pytest.mark.parametrize("p", [
    payload(DOCTOR_SKILLS, DOCTOR_JOB, need=12, sector=MED),
    payload([], DOCTOR_JOB, readable=False, need=24),
    payload([skill("Kotlin", 4, "ASSESSED")], [("Swift", "REQUIRED", 3), ("Android", "PREFERRED", 2)], state="NONE_DECLARED", need=6),
    payload([skill("Lão khoa", 2, "DECLARED", MED)], DOCTOR_JOB, state="DATED", entries=[entry(2020, 30, "Kế toán")], need=12, sector=MED,
            education="Cao đẳng", quals=[{"kind": "DEGREE", "name": "BACHELOR", "requirement": "REQUIRED"}]),
])
def test_bounds_and_determinism(p):
    out = match(p)
    assert 0.0 <= out["score_low"] <= out["score"] <= out["score_high"] <= 1.0
    assert out == match(p)
    for c in out["criteria"]:
        assert c["low"] <= c["provisional"] <= c["high"]


# ---------------------------------------------------------------- skills: presence vs level, match types

def test_presence_is_not_a_verified_level():
    out = match(payload([skill("Lão khoa", sector=MED)], [("Lão khoa", "REQUIRED", 3)]))
    r = req(out, "Lão khoa")
    assert (r["low"], r["high"], r["level"]) == (0.5, 1.0, None) and r["status"] == "VERIFICATION_REQUIRED"
    assert r["evidenceSource"] == "CV_EXTRACTED"


def test_declared_level_only_bounds_the_range():
    r = req(match(payload([skill("Excel", 1, "DECLARED")], [("Excel", "REQUIRED", 3)])), "Excel")
    assert r["low"] == 0.5 and r["high"] == pytest.approx(0.5 + 0.5 * engine.level_fit(1, 3), abs=1e-4)
    assert r["evidenceSource"] == "SELF_DECLARED"


def test_not_found_is_unknown_not_proof_of_absence():
    out = match(payload([skill("Excel")], [("SQL", "REQUIRED", 2)]))
    assert req(out, "SQL")["status"] == "UNKNOWN" and out["eligibility"] == "INSUFFICIENT_DATA"


def test_only_an_assessment_can_say_not_satisfied():
    out = match(payload([skill("SQL", 0, "ASSESSED")], [("SQL", "REQUIRED", 2)]))
    assert req(out, "SQL")["status"] == "NOT_SATISFIED" and out["eligibility"] == "REQUIREMENTS_NOT_MET"
    low = match(payload([skill("SQL", 1, "ASSESSED")], [("SQL", "REQUIRED", 3)]))
    assert req(low, "SQL")["status"] == "PARTIALLY_SATISFIED" and low["eligibility"] == "REQUIREMENTS_NOT_MET"


def test_kotlin_is_not_swift_and_android_is_not_ios():
    out = match(payload([skill("Kotlin", 4, "ASSESSED"), skill("Android", 4, "ASSESSED")],
                        [("Swift", "REQUIRED", 2), ("iOS", "REQUIRED", 2)]))
    for name in ("Swift", "iOS"):
        r = req(out, name)
        assert r["matchType"] == "TRANSFERABLE_SKILL" and r["status"] == "PARTIALLY_SATISFIED"
        assert r["high"] <= 0.4 + 1e-9                                    # capped by the curated relation weight
    assert out["matched_skills"] == [] and out["eligibility"] != "REQUIREMENTS_MET"
    assert any("chuyển đổi" in x for x in out["eligibility_reasons"])


def test_match_types_exact_alias_related_prerequisite():
    out = match(payload([skill("JavaScript", alias=True), skill("Lão khoa"), skill("Kotlin")],
                        [("JavaScript", "PREFERRED", 1), ("Khám chữa bệnh", "PREFERRED", 1), ("Android", "PREFERRED", 1),
                         ("Lão khoa", "PREFERRED", 1)]))
    assert req(out, "JavaScript")["matchType"] == "ALIAS_MATCH"
    # Even a level-1 requirement is not SATISFIED by presence alone: no level is verified (principle 1).
    assert req(out, "Lão khoa")["matchType"] == "EXACT_MATCH"
    assert req(out, "Lão khoa")["status"] == "VERIFICATION_REQUIRED"
    assert req(out, "Khám chữa bệnh")["matchType"] == "RELATED_SKILL"
    assert req(out, "Android")["matchType"] == "PREREQUISITE"


def test_assessment_verifies_levels_without_adding_points_twice():
    job = [("SQL", "REQUIRED", 2)]
    cv_only, assessed = match(payload([skill("SQL")], job)), match(payload([skill("SQL", 3, "ASSESSED")], job))
    a = crit(assessed, "assessment")
    assert a["weight"] == 0.0 and a["contribution"] == 0.0 and a["scored"] is False
    assert crit(assessed, "skills")["low"] == 1.0 and crit(cv_only, "skills")["high"] == 1.0  # same ceiling
    assert assessed["score"] > cv_only["score"] and assessed["evidence_coverage"] > cv_only["evidence_coverage"]


# ---------------------------------------------------------------- experience: total vs relevant, 4 states

def test_relevant_experience_is_separate_from_total():
    tax = "Kế toán - Tài chính"
    out = match(payload([skill("Kế toán thuế", sector=tax)], [("Kế toán thuế", "REQUIRED", 2, tax)], state="DATED", need=24,
                        sector=tax, title="Kế toán thuế", entries=[entry(2021, 12, "Kế toán thuế công ty A"),
                                                       entry(2023, 24, "Nhân viên bán hàng")]))
    e = crit(out, "experience")
    assert (e["relevant"], e["total"]) == (12, 36) and (e["low"], e["high"]) == (0.5, 1.0)
    assert e["status"] == "VERIFICATION_REQUIRED"


@pytest.mark.parametrize("state, status, nodata", [("NONE_DECLARED", "NOT_SATISFIED", False),
                                                    ("UNDATED", "UNKNOWN", True), ("UNKNOWN", "UNKNOWN", True)])
def test_experience_states(state, status, nodata):
    e = crit(match(payload([], [], state=state, need=12)), "experience")
    assert (e["status"], e["nodata"]) == (status, nodata)


def test_known_shortfall_is_not_met():
    out = match(payload([], [], state="DATED", need=24, entries=[entry(2024, 6, "Thực tập")]))
    assert crit(out, "experience")["status"] == "PARTIALLY_SATISFIED" and out["eligibility"] == "REQUIREMENTS_NOT_MET"


# ---------------------------------------------------------------- education, certification

BACHELOR = [{"kind": "DEGREE", "name": "BACHELOR", "requirement": "REQUIRED"},
            {"kind": "MAJOR", "name": "Kế toán", "requirement": "REQUIRED"}]


def test_education_degree_and_major():
    ok = crit(match(payload([], [], education="Cử nhân Kế toán, Đại học Kinh tế 2018 - 2022", quals=BACHELOR)), "education")
    assert ok["low"] == 1.0 and ok["status"] == "VERIFICATION_REQUIRED"   # stated in the CV, diploma not verified
    lower = match(payload([], [], education="Cao đẳng Kế toán", quals=BACHELOR))
    assert crit(lower, "education")["items"][0]["status"] == "NOT_SATISFIED"
    assert lower["eligibility"] == "REQUIREMENTS_NOT_MET"
    missing = crit(match(payload([], [], quals=BACHELOR)), "education")
    assert missing["nodata"] and (missing["low"], missing["high"]) == (0.0, 1.0)


def test_education_without_structured_requirement_is_not_applicable_and_unavailable_is_reported():
    assert crit(match(payload([], [], quals=[])), "education")["status"] == "NOT_APPLICABLE"
    out = match(payload([], [], quals=None))
    assert crit(out, "education")["status"] == "NOT_APPLICABLE" and out["limitations"]


def test_certification_structured():
    lic = [{"kind": "LICENSE", "name": "Chứng chỉ hành nghề khám chữa bệnh", "requirement": "REQUIRED"}]
    found = match(payload([], [], certs="Chứng chỉ hành nghề khám chữa bệnh số ...", quals=lic))
    assert crit(found, "certification")["items"][0]["status"] == "VERIFICATION_REQUIRED"
    assert found["eligibility"] == "VERIFICATION_REQUIRED"
    absent = match(payload([], [], quals=lic))
    assert crit(absent, "certification")["items"][0]["status"] == "UNKNOWN"
    assert absent["eligibility"] == "INSUFFICIENT_DATA"                  # never assumed met, never "has none"



def test_negated_certificate_is_not_counted():
    """okf-2.1: "chưa có chứng chỉ X" is not evidence of X; an affirmed mention on another line still is."""
    ielts = [{"kind": "CERTIFICATION", "name": "IELTS", "requirement": "REQUIRED"}]
    neg = match(payload([], [], certs="Chưa có chứng chỉ IELTS, đang ôn thi", quals=ielts))
    assert crit(neg, "certification")["items"][0]["status"] == "UNKNOWN"
    neg_en = match(payload([], [], text="Certificates: none yet, without IELTS", quals=ielts))
    assert crit(neg_en, "certification")["items"][0]["status"] == "UNKNOWN"
    mixed = match(payload([], [], certs="Chưa có chứng chỉ TOEIC\nIELTS 6.5 (2025)", quals=ielts))
    assert crit(mixed, "certification")["items"][0]["status"] == "VERIFICATION_REQUIRED"
    after_stop = match(payload([], [], certs="Chưa có TOEIC nhưng đã có IELTS 7.0", quals=ielts))
    assert crit(after_stop, "certification")["items"][0]["status"] == "VERIFICATION_REQUIRED"


def test_version_is_2_3():
    assert match(payload([], []))["version"] == "okf-2.3.0"


def test_unreadable_experience_earns_nothing_but_keeps_the_range():
    """okf-2.3: a required experience the CV gives no data for adds 0 to the fit score, not half of its weight."""
    p = payload([skill("React", 3, "ASSESSED")], [("React", "REQUIRED", 2)], need=12)
    out = match(p)
    exp = crit(out, "experience")
    assert exp["nodata"] and exp["provisional"] == 0.0 and (exp["low"], exp["high"]) == (0.0, 1.0)
    assert out["score"] == pytest.approx(out["score_low"], abs=1e-3) and out["score_high"] > out["score"]


# ---------------------------------------------------------------- domain

def test_one_skill_of_the_sector_is_not_full_domain():
    d = crit(match(payload([skill("Lão khoa", sector=MED)], [], sector=MED, field=MED)), "domain")
    assert d["low"] == pytest.approx(1 / 3, abs=1e-4)


def test_domain_mixes_skills_education_and_relevant_experience():
    # The relevant year needs a job title and a specialist job skill named in the entry (RELEVANCE_RULES).
    p = payload([skill(n, sector=MED) for n in ("Lão khoa", "Nội khoa", "Nhi khoa")] + [skill("Excel", sector="Kế toán - Tài chính")],
                [("Lão khoa", "REQUIRED", 2, MED)], sector=MED, field=MED, education="Đại học Y Dược", state="DATED",
                title="Bác sĩ Lão khoa", entries=[entry(2020, 12, "Bác sĩ Lão khoa bệnh viện"), entry(2021, 12, "Bán hàng")])
    d = crit(match(p), "domain")
    assert d["low"] == pytest.approx((3 / 4 + 1 + 12 / 24) / 3, abs=1e-4) and d["coverage"] == 1.0
