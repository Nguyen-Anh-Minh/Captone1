"""Acceptance tests of MASTER PROMPT ADDENDUM §10/§16 on the REAL knowledge base (migration 0032 data, generated
from docs/demo-data/generator/spec_taxonomy.py + the dictionary snapshot of the dev database). They are tests of the
data, not rules in the engine. Skipped where the repository docs are not present (inside the AI image)."""
import json
import pathlib

import pytest

from app.services.career_search import CareerIndex

ROOT = pathlib.Path(__file__).resolve().parents[3] / "docs" / "demo-data" / "taxonomy"
pytestmark = pytest.mark.skipif(not (ROOT / "taxonomy.json").exists(), reason="repository docs not available")


@pytest.fixture(scope="module")
def idx() -> CareerIndex:
    tax = json.loads((ROOT / "taxonomy.json").read_text(encoding="utf-8"))
    snap = json.loads((ROOT / "dictionary_snapshot_20261127.json").read_text(encoding="utf-8"))
    moves = {"Logistics", "Import-Export", "Quản lý chuỗi cung ứng"}
    skills = [(n, sec) for n, _c, sec in snap["skills"]]
    skills = [(n, "Logistics - Chuỗi cung ứng" if n in moves else sec) for n, sec in skills]
    skills += [(s[0], s[2]) for s in tax["skills"]]
    ids = {n: i + 1 for i, (n, _) in enumerate(skills)}
    nodes, links = [], []
    key = {}
    for i, (ind, kind, name, en, aliases, pkind, pname, sk) in enumerate(tax["nodes"]):
        key[(ind, kind, name)] = i + 1
        nodes.append(dict(id=i + 1, parent_id=key.get((ind, pkind, pname)), kind=kind, name=name, name_en=en,
                          aliases=aliases, industry=ind))
        links += [{"skill_id": ids[s], "node_id": i + 1} for s in sk]
    rels = [{"from": a, "to": b, "relation": r} for a, b, r in snap["relations"]]
    rels += [{"from": a, "to": b, "relation": r} for a, b, r, _w in tax["relations"]]
    aliases = [(ids[o], a) for a, o in snap["aliases"] if o in ids]
    return CareerIndex.build(nodes, links, [{"id": i, "canonical_name": n, "sector": s} for n, (i, s) in
                                            ((n, (ids[n], s)) for n, s in skills)], aliases, rels)


def g(idx, query, *skills):
    hit = idx.classify(idx.expand(query), {idx.skill_keys[k] for k in (s.lower() for s in skills) for k in [k] if k in idx.skill_keys}
                       | {i for i, n in idx.skill_names.items() if n in skills})
    return hit[0] if hit else None


@pytest.mark.parametrize("query,skill", [
    ("Lập trình di động", "Android"), ("Lập trình di động", "iOS"), ("Lập trình di động", "Flutter"),
    ("Kế toán", "Kế toán tổng hợp"), ("Kế toán", "Kế toán thuế"), ("Kế toán", "Kế toán công nợ"),
    ("Digital Marketing", "SEO"), ("Digital Marketing", "SEM"), ("Digital Marketing", "Content Marketing"),
    ("Chăm sóc sức khỏe", "Điều dưỡng"), ("Chăm sóc sức khỏe", "Chăm sóc người cao tuổi"), ("Chăm sóc sức khỏe", "Phục hồi chức năng"),
    ("Thiết kế kỹ thuật", "AutoCAD"), ("Thiết kế kỹ thuật", "BIM"),
    ("Quản lý kho", "Quản lý kho"), ("Luyện thi IELTS", "Luyện thi IELTS"), ("Tuyển dụng", "Recruitment"),
])
def test_hr_keyword_search_examples_of_section_10(idx, query, skill):
    assert g(idx, query, skill) in ("DIRECT", "RELATED")  # found, in the group its evidence supports


@pytest.mark.parametrize("query,skill,_expected", [
    ("Android", "iOS", "TRANSFERABLE"), ("Laptop Repair", "Computer Hardware", "RELATED"),
    ("Nội khoa", "Lão khoa", "RELATED"), ("Kế toán tổng hợp", "Kế toán thuế", "RELATED"),
    ("Phân tích tài chính", "Phân tích đầu tư", "RELATED"), ("SEO", "SEM", "RELATED"),
    ("Google Ads", "Facebook Ads", "TRANSFERABLE"), ("Photoshop", "Illustrator", "RELATED"),
    ("Figma", "Adobe XD", "RELATED"), ("Revit", "AutoCAD", "RELATED"), ("Luật thương mại", "Luật doanh nghiệp", "RELATED"),
    ("Giảng dạy tiếng Anh", "Luyện thi IELTS", "RELATED"), ("Talent Acquisition", "Recruitment", "RELATED"),
    ("Lễ tân khách sạn", "Quan hệ khách hàng khách sạn", "RELATED"), ("Quản lý kho", "Quản lý tồn kho", "RELATED"),
])
def test_required_pairs_of_section_16_are_related_never_the_same_skill(idx, query, skill, _expected):
    got = g(idx, query, skill)
    assert got in ("RELATED", "TRANSFERABLE"), got  # never DIRECT: related or transferable only (§5)


@pytest.mark.parametrize("query,skills", [
    ("Android", ["Kế toán tổng hợp", "Excel"]),              # accountant with Excel is not an Android developer
    ("Khám chữa bệnh", ["Digital Marketing", "Communication"]),  # marketer with communication is not a doctor
    ("UI/UX Design", ["React", "JavaScript"]),               # developer is not a designer by default
    ("Kế toán", ["Excel", "Communication", "Teamwork"]),     # generic skills only
])
def test_cross_industry_cases_are_not_matches(idx, query, skills):
    assert g(idx, query, *skills) in (None, "TRANSFERABLE")


def test_every_industry_has_a_tree(idx):
    industries = {n.industry for n in idx.nodes.values()}
    assert len(industries) == 11


@pytest.mark.parametrize("query,skill", [("Kế toán", "Kế toán tổng hợp"), ("Lập trình di động", "Android"),
                                         ("Chăm sóc sức khỏe", "Điều dưỡng"), ("Thiết kế kỹ thuật", "AutoCAD")])
def test_broad_queries_put_the_core_profession_in_the_direct_group(idx, query, skill):
    assert g(idx, query, skill) == "DIRECT"
