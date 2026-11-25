"""Adjacent-domain suggestions (app/services/adjacent.py): umbrellas from the ontology, no score changes."""
from __future__ import annotations

from app.services.adjacent import domains, pick, umbrellas

RELS = [
    {"from": "Android", "to": "Mobile Development", "relation": "IMPLIES", "weight": 0.85},
    {"from": "iOS", "to": "Mobile Development", "relation": "IMPLIES", "weight": 0.85},
    {"from": "Flutter", "to": "Mobile Development", "relation": "IMPLIES", "weight": 0.8},
    {"from": "UIKit", "to": "iOS", "relation": "IMPLIES", "weight": 0.85},
    {"from": "React Native", "to": "React", "relation": "IMPLIES", "weight": 0.7},
    {"from": "Next.js", "to": "React", "relation": "IMPLIES", "weight": 0.85},
    {"from": "Android", "to": "iOS", "relation": "SIMILAR", "weight": 0.4},
]
ANDROID = ["Android", "Kotlin", "REST API", "Git", "Mobile UI"]
IOS_ROW = {"jobId": "ios", "okfScore": 0.04, "matchedSkills": ["REST API", "Git", "Mobile UI"],
           "missingSkills": ["iOS", "Swift", "Xcode", "UIKit"]}
IOS_SKILLS = {"ios": [{"name": n, "requirement": "REQUIRED"} for n in ["iOS", "Swift", "Xcode", "UIKit", "REST API", "Git"]]
              + [{"name": "Mobile UI", "requirement": "PREFERRED"}]}


def test_umbrella_needs_two_strong_implies_edges():
    umb = umbrellas(RELS)
    assert set(umb) == {"mobile development"}          # React has one strong edge only, iOS one (UIKit)
    assert umb["mobile development"][0] == "Mobile Development"


def test_profile_domain_from_skill_or_umbrella_itself():
    umb = umbrellas(RELS)
    assert domains(["Kotlin", "Android"], umb) == {"mobile development"}
    assert domains(["Mobile Development"], umb) == {"mobile development"}
    assert domains(["SQL"], umb) == set()


def test_android_student_gets_ios_job_with_what_is_missing():
    out = pick(ANDROID, [IOS_ROW], IOS_SKILLS, RELS)
    assert [r["jobId"] for r in out] == ["ios"]
    assert out[0]["sharedDomains"] == ["Mobile Development"]
    assert out[0]["missingRequired"] == ["iOS", "Swift", "Xcode", "UIKit"]
    assert out[0]["okfScore"] == 0.04                       # score untouched


def test_needs_two_matched_skills_and_a_missing_required_skill_in_the_domain():
    weak = {**IOS_ROW, "matchedSkills": ["Git"]}
    assert pick(ANDROID, [weak], IOS_SKILLS, RELS) == []
    other = {"jobId": "x", "okfScore": 0.3, "matchedSkills": ["Git", "REST API"], "missingSkills": ["Docker"]}
    assert pick(ANDROID, [other], {"x": [{"name": "Docker", "requirement": "REQUIRED"}]}, RELS) == []
    assert pick(["SQL", "Excel"], [IOS_ROW], IOS_SKILLS, RELS) == []


def test_preferred_skills_do_not_make_a_job_adjacent():
    skills = {"ios": [{"name": "iOS", "requirement": "PREFERRED"}, {"name": "REST API", "requirement": "REQUIRED"}]}
    row = {**IOS_ROW, "missingSkills": ["iOS"]}
    assert pick(ANDROID, [row], skills, RELS) == []
