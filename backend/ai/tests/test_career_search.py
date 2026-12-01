"""Universal career taxonomy search (MASTER PROMPT ADDENDUM §10, §16): same code for every industry, data-driven."""
from app.services.career_search import CareerIndex

SKILLS = [
    (1, "Android", "IT"), (2, "iOS", "IT"), (3, "Flutter", "IT"), (4, "React", "IT"), (5, "Excel", None),
    (10, "Kế toán tổng hợp", "KT"), (11, "Kế toán thuế", "KT"), (12, "Kế toán công nợ", "KT"), (13, "Công nợ phải thu", "KT"),
    (20, "Điều dưỡng", "YT"), (21, "Chăm sóc người cao tuổi", "YT"), (22, "Vật lý trị liệu", "YT"), (23, "Communication", None),
    (30, "SEO", "MK"), (31, "SEM", "MK"), (32, "Google Ads", "MK"),
]
NODES = [
    dict(id=1, parent_id=None, kind="DOMAIN", name="Phát triển phần mềm", name_en="Software Development", aliases='["lập trình"]', industry="IT"),
    dict(id=2, parent_id=1, kind="SPECIALIZATION", name="Lập trình di động", name_en="Mobile Development",
         aliases='["phát triển ứng dụng điện thoại"]', industry="IT"),
    dict(id=3, parent_id=1, kind="SPECIALIZATION", name="Frontend", name_en=None, aliases=None, industry="IT"),
    dict(id=4, parent_id=2, kind="JOB_ROLE", name="Android Developer", name_en=None, aliases=None, industry="IT"),
    dict(id=10, parent_id=None, kind="DOMAIN", name="Kế toán", name_en="Accounting", aliases=None, industry="KT"),
    dict(id=11, parent_id=10, kind="SPECIALIZATION", name="Kế toán tổng hợp", name_en=None, aliases=None, industry="KT"),
    dict(id=12, parent_id=10, kind="SPECIALIZATION", name="Kế toán thuế", name_en=None, aliases=None, industry="KT"),
    dict(id=20, parent_id=None, kind="DOMAIN", name="Điều dưỡng", name_en="Nursing", aliases='["chăm sóc sức khỏe"]', industry="YT"),
    dict(id=21, parent_id=None, kind="DOMAIN", name="Phục hồi chức năng", name_en=None, aliases='["chăm sóc sức khỏe"]', industry="YT"),
    dict(id=30, parent_id=None, kind="DOMAIN", name="Marketing", name_en=None, aliases=None, industry="MK"),
    dict(id=31, parent_id=30, kind="SPECIALIZATION", name="Digital Marketing", name_en=None, aliases=None, industry="MK"),
]
LINKS = [(1, 2), (2, 2), (3, 2), (1, 4), (4, 3), (10, 11), (5, 11), (12, 11), (13, 11), (11, 12), (5, 12),
         (20, 20), (21, 20), (22, 21), (30, 31), (31, 31), (32, 31), (5, 31)]
RELATIONS = [{"from": "Android", "to": "iOS", "relation": "SIMILAR", "weight": 0.4},
             {"from": "Công nợ phải thu", "to": "Kế toán công nợ", "relation": "IMPLIES", "weight": 0.75},
             {"from": "SEO", "to": "SEM", "relation": "SIMILAR", "weight": 0.5}]


def index() -> CareerIndex:
    return CareerIndex.build(NODES, [{"skill_id": s, "node_id": n} for s, n in LINKS],
                             [{"id": i, "canonical_name": n, "sector": s} for i, n, s in SKILLS],
                             [(1, "lập trình android")], RELATIONS)


def group(idx, query, skills):
    hit = idx.classify(idx.expand(query), set(skills))
    return hit[0] if hit else None


def test_a_domain_query_finds_every_specialisation_under_it():
    idx = index()
    for sid in (1, 2, 3):  # Android, iOS, Flutter developers
        assert group(idx, "Lập trình di động", [sid]) == "DIRECT"
    assert group(idx, "Mobile Development", [2]) == "DIRECT"
    assert group(idx, "phat trien ung dung dien thoai", [3]) == "DIRECT"  # no accents, Vietnamese alias


def test_same_domain_sibling_is_related_not_direct():
    idx = index()
    assert group(idx, "Lập trình di động", [4]) == "RELATED"  # React: same software domain, other specialisation
    assert group(idx, "Kế toán thuế", [10]) == "RELATED"


def test_a_named_skill_is_direct_and_its_neighbours_never_are():
    idx = index()
    assert group(idx, "Android", [1]) == "DIRECT"
    assert group(idx, "lập trình android", [1]) == "DIRECT"
    assert group(idx, "Android", [2]) == "RELATED"  # iOS for Android: same specialization, never a match
    assert group(idx, "SEO", [31]) == "RELATED"
    assert group(idx, "Công nợ phải thu", [12]) == "RELATED"  # IMPLIES neighbour


def test_a_similar_skill_outside_the_specialization_is_only_transferable():
    idx = CareerIndex.build(NODES[:2], [{"skill_id": 1, "node_id": 2}],
                            [{"id": i, "canonical_name": n, "sector": s} for i, n, s in SKILLS], [], RELATIONS)
    assert group(idx, "Android", [2]) == "TRANSFERABLE"


def test_broad_terms_cover_their_professions_in_any_industry():
    idx = index()
    assert {group(idx, "Kế toán", [s]) for s in (10, 11, 12, 13)} == {"DIRECT"}
    assert group(idx, "Chăm sóc sức khỏe", [21]) == "DIRECT"
    assert group(idx, "Chăm sóc sức khỏe", [22]) == "DIRECT"
    assert group(idx, "Digital Marketing", [32]) == "DIRECT"


def test_cross_industry_skills_never_make_someone_part_of_a_profession():
    idx = index()
    assert group(idx, "Kế toán", [5]) is None            # Excel alone is not accounting
    assert group(idx, "Digital Marketing", [5, 23]) is None
    assert group(idx, "Lập trình di động", [10, 5]) is None  # an accountant is not a mobile developer
    assert group(idx, "Chăm sóc sức khỏe", [23, 30]) is None  # communication + SEO is not health care
    assert group(idx, "Excel", [5]) == "DIRECT"           # unless the query names the skill itself


def test_unread_cv_is_insufficient_data_never_a_guess_and_unknown_terms_resolve_to_nothing():
    idx = index()
    assert group(idx, "Kế toán", []) == "INSUFFICIENT"
    exp = idx.expand("Nông nghiệp công nghệ cao")
    assert exp["skills"] == [] and exp["nodes"] == []
