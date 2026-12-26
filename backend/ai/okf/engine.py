"""
OKF — Ontology-based Knowledge Framework: explainable hybrid matching (docs/evaluation/SCORING_METHODOLOGY.md).

Pure and deterministic: no I/O, no LLM, same input -> same output. Input/output follow app/adapters/okf/contract.py,
so Student and HR pages reach it through the same OKF Adapter and MatchingService (OKF_PYTHON_ENTRY=okf.engine:match).
okf-1.1 is kept unchanged in okf/legacy_v1.py for the benchmark.

Principles (each one is a test in tests/test_okf_v2.py):
  * The score is a weighted sum of criteria taken from the job's own requirements: skills, experience, education,
    certification/licence, domain. A criterion the job does not ask for is NOT_APPLICABLE: it leaves the denominator
    and the other weights are renormalised.
  * Presence of a skill and its level are separate evidence. A skill named in the CV proves presence, never a level;
    only an assessment proves a level, a self-declared level only bounds it. Not finding a skill in the CV is "no
    evidence" (UNKNOWN), not proof the candidate lacks it.
  * Facts the CV states (a degree, a certificate, dated work periods) count as CV_EXTRACTED evidence and are flagged
    for verification; nothing is assumed when the CV is silent.
  * Every requirement and criterion has a range [low, high]: low = what the evidence supports, high = what verifying
    the evidence already present could reach. Requirements without any evidence are 0 in both (no speculation).
    `score` (the provisional score) = low + UNVERIFIED_PRIOR × (high − low), shown WITH its range, never alone.
  * `evidence_coverage` = share of the applicable weight backed by evaluable evidence (not 1 − range width).
  * Assessment results verify skill levels inside the skills criterion; they are not added a second time.
  * Hard requirements are reported as `eligibility`, separately from the score: no penalty points, nothing counted
    twice, and a high score can never hide a missing requirement.
  * Candidate preferences are NOT an input: this is professional fit only (preference fit is computed by Core).
  * okf-2.2 bonus: evidence a CV shows beyond the job's scored requirements (work or internship experience when the job
    does not require any, projects that use the job's skills, recognised certificates the job did not declare as
    structured requirements) adds at most BONUS_CAP. A CV without them loses nothing, and nothing already scored by a
    criterion is added again.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

VERSION = "okf-2.3.0"  # 2.1: relevant vs unrelated experience; negated credentials not counted. 2.2: capped bonus
#                        (work/internship experience, projects using the job's skills, recognised certificates), never a penalty.
#                        2.3: a criterion the CV gives no data for counts 0 in the fit score (still [0, 1] in the range).

# Baseline weights for evaluation, not an industry standard (SCORING_METHODOLOGY.md §3). Assessment has no weight of
# its own: it verifies levels inside "skills" (no double counting); its 10% of the brief went to "domain".
CRITERIA_WEIGHTS = {"skills": 0.40, "experience": 0.25, "education": 0.15, "certification": 0.10, "domain": 0.10,
                    "assessment": 0.0}
WEIGHT_REQUIRED, WEIGHT_PREFERRED = 1.0, 0.4
PRESENCE_SHARE = 0.5        # share of a skill requirement proven by presence; the rest needs a level
UNVERIFIED_PRIOR = 0.5      # provisional score: unverified evidence counted halfway (shown with the range)
MIN_DOMAIN_SKILLS = 3       # one skill of the sector is not enough to call the candidate a specialist of it
SUFFICIENCY = (0.25, 0.6)   # evidence coverage below -> INSUFFICIENT, below -> LIMITED (display thresholds)

VERIFIED_SOURCES = ("ASSESSED", "ASSESSED_UNREVIEWED")
CONFIDENCE = {"ASSESSED": 1.0, "ASSESSED_UNREVIEWED": 0.8, "DECLARED": 0.6, "CV": 0.4}
SOURCE_LABEL = {"ASSESSED": "đã xác thực qua bài đánh giá", "ASSESSED_UNREVIEWED": "đánh giá bằng bộ câu chưa duyệt",
                "DECLARED": "tự khai", "CV": "có trong CV, chưa đánh giá mức"}
CRITERION_LABEL = {"skills": "Kỹ năng", "experience": "Kinh nghiệm liên quan", "education": "Học vấn",
                   "certification": "Chứng chỉ / giấy phép", "domain": "Lĩnh vực chuyên môn",
                   "assessment": "Kết quả đánh giá (xác minh mức kỹ năng)"}
MATCH_TYPE = {"direct": "EXACT_MATCH", "IMPLIES": "RELATED_SKILL", "IMPLIES×2": "RELATED_SKILL",
              "SIMILAR": "TRANSFERABLE_SKILL", "PREREQUISITE": "PREREQUISITE"}
DEGREE_ORDER = ["VOCATIONAL", "COLLEGE", "BACHELOR", "MASTER", "DOCTORATE"]  # Core jobs/domain/qualifications.ts
DEGREE_LABEL = {"VOCATIONAL": "Trung cấp", "COLLEGE": "Cao đẳng", "BACHELOR": "Đại học",
                "MASTER": "Thạc sĩ", "DOCTORATE": "Tiến sĩ"}

SATISFIED, PARTIAL, NOT_SATISFIED = "SATISFIED", "PARTIALLY_SATISFIED", "NOT_SATISFIED"
UNKNOWN, NOT_APPLICABLE, VERIFY = "UNKNOWN", "NOT_APPLICABLE", "VERIFICATION_REQUIRED"


def _key(name: str) -> str:
    text = unicodedata.normalize("NFD", (name or "").replace("Đ", "D").replace("đ", "d"))
    return " ".join("".join(c for c in text if unicodedata.category(c) != "Mn").lower().split())


def _has_phrase(text_key: str, phrase: str) -> bool:
    p = _key(phrase)
    return bool(p) and re.search(rf"(?<![a-z0-9]){re.escape(p)}(?![a-z0-9])", text_key) is not None


_STOP = {"va", "cac", "cua", "cho", "voi", "tai", "the", "and", "for", "with", "nhan", "vien", "thuc", "tap", "sinh",
         "intern", "fresher", "junior", "senior", "middle", "nam", "kinh", "nghiem", "chuyen", "developer",
         "engineer", "specialist", "staff", "officer", "assistant", "executive", "manager", "lead"}

# Same negation rule as app/services/cv_parser.NEGATED_CLAUSE (this package cannot import the app; test_negation
# checks both stay identical): "chưa có chứng chỉ IELTS" is not evidence of IELTS.
_NEGATION_CUES = (
    r"chua co|chua tung|chua biet|chua lam|chua su dung|chua dung|chua thanh thao|khong co|khong biet|khong su dung|"
    r"khong thanh thao|khong ranh|no experience|no knowledge|not familiar|never used|never worked|lack of|"
    r"do not know|don t know|without")
_CLAUSE_STOPS = r"nhung|tuy nhien|ma|song|con|but|however|yet|though|although|whereas|while"
NEGATED_CLAUSE = re.compile(
    rf"\b(?:{_NEGATION_CUES})\b(?!\s+(?:chi|only)\b)(?:(?!\b(?:{_CLAUSE_STOPS})\b)[^.,;:!?\n])*")


def _affirmed(text: str) -> str:
    """Folded text without negated clauses (keeps line breaks and punctuation, so clauses stay apart)."""
    folded = unicodedata.normalize("NFD", (text or "").replace("Đ", "D").replace("đ", "d"))
    folded = "".join(c for c in folded if unicodedata.category(c) != "Mn").lower().replace("'", " ").replace("’", " ")
    return NEGATED_CLAUSE.sub(" ", folded)


def _words(text: str) -> set[str]:
    return {w for w in re.split(r"[^a-z0-9]+", _key(text)) if len(w) > 2 and w not in _STOP}


@dataclass(frozen=True)
class Evidence:
    strength: float      # 0..1, how directly the candidate's skill proves the job skill
    via: str | None      # candidate skill name used (None = nothing)
    path: str            # "direct" | "IMPLIES" | "IMPLIES×2" | "SIMILAR" | "PREREQUISITE"


class Ontology:
    def __init__(self, relations: list[dict[str, Any]]):
        self.implies: dict[str, dict[str, float]] = {}
        self.similar: dict[str, dict[str, float]] = {}
        self.prereq: dict[str, dict[str, float]] = {}
        for r in relations:
            a, b, w = _key(r["from"]), _key(r["to"]), float(r.get("weight") or 0)
            kind = r.get("relation")
            if kind == "IMPLIES":
                self._put(self.implies, a, b, w)
            elif kind == "SIMILAR":
                self._put(self.similar, a, b, w)
                self._put(self.similar, b, a, w)
            elif kind == "PREREQUISITE":
                self._put(self.prereq, a, b, w)

    @staticmethod
    def _put(table: dict[str, dict[str, float]], a: str, b: str, w: float) -> None:
        table.setdefault(a, {})[b] = max(w, table.get(a, {}).get(b, 0.0))

    def strength(self, have: str, want: str) -> tuple[float, str]:
        """Best evidence that knowing `have` gives for `want`. Only curated relations count: Kotlin -> Swift is a
        SIMILAR edge (transferable, weight < 1), never equality."""
        if have == want:
            return 1.0, "direct"
        best = (0.0, "")
        one = self.implies.get(have, {})
        if want in one:
            best = max(best, (one[want], "IMPLIES"))
        for mid, w1 in one.items():  # two hops: Next.js ⇒ React ⇒ JavaScript
            w2 = self.implies.get(mid, {}).get(want)
            if w2:
                best = max(best, (w1 * w2, "IMPLIES×2"))
        if want in self.similar.get(have, {}):
            best = max(best, (self.similar[have][want], "SIMILAR"))
        if want in self.prereq.get(have, {}):
            best = max(best, (self.prereq[have][want], "PREREQUISITE"))
        return best


def _evidence(onto: Ontology, want: str, candidate: dict[str, dict[str, Any]]) -> Evidence:
    best = Evidence(0.0, None, "")
    for key, skill in candidate.items():
        s, path = onto.strength(key, _key(want))
        if s > best.strength:
            best = Evidence(s, skill["name"], path)
    return best


def level_fit(level: int, need: int) -> float:
    """1 at or above the required level; falls off faster than linearly below it (level 1 of 2 -> 0.35)."""
    if level >= need:
        return 1.0
    if level <= 0:
        return 0.0
    return max(0.2, (level / need) ** 1.5)


def _item(weight: float, low: float, high: float, coverage: float, status: str, **extra: Any) -> dict[str, Any]:
    return {"weight": weight, "low": round(low, 4), "high": round(max(low, high), 4), "coverage": round(coverage, 4),
            "status": status, **extra}


# ---------------------------------------------------------------- skills (+ assessment as verification)

def _skill_requirement(onto: Ontology, js: dict[str, Any], candidate: dict[str, dict[str, Any]]) -> dict[str, Any]:
    required = js.get("requirement") != "PREFERRED"
    need = int(js.get("min_level") or (2 if required else 1))
    base = {"skill": js["name"], "requirement": "REQUIRED" if required else "PREFERRED", "requiredLevel": need}
    weight = WEIGHT_REQUIRED if required else WEIGHT_PREFERRED
    ev = _evidence(onto, js["name"], candidate)
    if not ev.via:
        return _item(weight, 0, 0, 0, UNKNOWN, **base, matchType="NO_MATCH", via=None, path=None, level=None,
                     levelSource=None, evidenceSource=None,
                     reason="Chưa có bằng chứng trong CV (không có kỹ năng này hay kỹ năng liên quan)")
    skill = candidate[_key(ev.via)]
    source = skill.get("level_source") or ("DECLARED" if skill.get("proficiency") is not None else "CV")
    if skill.get("proficiency") is None:
        source = "CV"
    related = ev.path != "direct"
    match_type = MATCH_TYPE[ev.path] if related else ("ALIAS_MATCH" if skill.get("alias") else "EXACT_MATCH")
    how = f" (từ {ev.via}, {MATCH_TYPE[ev.path]})" if related else ""
    common = {**base, "matchType": match_type, "via": ev.via, "path": ev.path, "levelSource": source,
              "evidenceSource": "ASSESSMENT_VERIFIED" if source in VERIFIED_SOURCES
              else ("SELF_DECLARED" if source == "DECLARED" else "CV_EXTRACTED")}
    presence = PRESENCE_SHARE * ev.strength
    level = skill.get("proficiency")
    if source in VERIFIED_SOURCES:
        level = int(level)
        if level <= 0:  # the assessment overrides the CV: the candidate does not have it at a usable level
            return _item(weight, 0, 0, 1, NOT_SATISFIED, **common, level=0,
                         reason=f"Bài đánh giá cho mức 0 / yêu cầu {need}{how}")
        if related:
            level = max(1, level - 1)  # knowledge carried over by a relation is one level lower
        value = presence + (1 - PRESENCE_SHARE) * ev.strength * level_fit(level, need)
        status = SATISFIED if (not related and level >= need) else PARTIAL
        return _item(weight, value, value, 1, status, **common, level=level,
                     reason=f"Mức {level} {SOURCE_LABEL[source]} / yêu cầu {need}{how}")
    # Presence evidenced, level not verified. A declared level only bounds what verification could confirm.
    cap = level_fit(max(1, int(level) - (1 if related else 0)), need) if source == "DECLARED" else 1.0
    high = presence + (1 - PRESENCE_SHARE) * ev.strength * cap
    if related:
        status = VERIFY if ev.path.startswith("IMPLIES") else PARTIAL
    else:
        status = VERIFY
    detail = (f"tự khai mức {level}, chưa xác minh" if source == "DECLARED" else "chưa đánh giá mức")
    return _item(weight, presence, high, PRESENCE_SHARE, status, **common, level=None, declaredLevel=level,
                 reason=f"Có trong CV{how}, {detail} (yêu cầu mức {need})")


def _aggregate(items: list[dict[str, Any]]) -> tuple[float, float, float]:
    """Weighted (low, high, coverage) of requirement items."""
    total = sum(i["weight"] for i in items)
    if not total:
        return 0.0, 0.0, 0.0
    low = sum(i["weight"] * i["low"] for i in items) / total
    high = sum(i["weight"] * i["high"] for i in items) / total
    coverage = sum(i["weight"] * i["coverage"] for i in items) / total
    return low, high, coverage


def _status_of(items: list[dict[str, Any]], low: float, high: float) -> str:
    statuses = {i["status"] for i in items}
    if statuses == {SATISFIED}:
        return SATISFIED
    if high == 0:
        return NOT_SATISFIED if NOT_SATISFIED in statuses else UNKNOWN
    if VERIFY in statuses or high > low:
        return VERIFY
    return PARTIAL


def _criterion(name: str, status: str, low: float = 0.0, high: float = 0.0, coverage: float = 0.0, reason: str = "",
               items: list[dict[str, Any]] | None = None, scored: bool = True, nodata: bool = False,
               **extra: Any) -> dict[str, Any]:
    """`nodata`: the criterion applies but there is no data at all to judge it (section missing, unreadable CV).
    okf-2.3: it earns 0 in the fit score (nothing is evidenced), counts as [0, 1] in the range (what the missing
    section could add) and 0 in the evidence coverage."""
    return {"criterion": name, "label": CRITERION_LABEL[name], "status": status, "low": round(low, 4),
            "high": round(max(low, high), 4), "coverage": round(coverage, 4), "reason": reason,
            "items": items or [], "scored": scored and status != NOT_APPLICABLE and CRITERIA_WEIGHTS[name] > 0,
            "nodata": nodata, **extra}


def _skills(reqs: list[dict[str, Any]]) -> dict[str, Any]:
    if not reqs:
        return _criterion("skills", NOT_APPLICABLE, reason="Tin không khai báo kỹ năng")
    low, high, cov = _aggregate(reqs)
    full = sum(r["status"] == SATISFIED for r in reqs)
    return _criterion("skills", _status_of(reqs, low, high), low, high, cov,
                      f"{full}/{len(reqs)} kỹ năng đã xác minh đạt mức yêu cầu", reqs)


def _assessment(reqs: list[dict[str, Any]]) -> dict[str, Any]:
    """Verification only (weight 0): which of the job's evidenced skills have an assessed level."""
    evidenced = [r for r in reqs if r["via"]]
    if not evidenced:
        return _criterion("assessment", NOT_APPLICABLE, reason="Không có kỹ năng liên quan để đánh giá")
    verified = [r["skill"] for r in evidenced if r["levelSource"] in VERIFIED_SOURCES]
    status = SATISFIED if len(verified) == len(evidenced) else (PARTIAL if verified else UNKNOWN)
    return _criterion("assessment", status, coverage=len(verified) / len(evidenced), scored=False,
                      reason=f"{len(verified)}/{len(evidenced)} kỹ năng liên quan đã có bài đánh giá; kết quả được "
                             "dùng để xác minh mức trong tiêu chí Kỹ năng, không cộng điểm lần hai",
                      verifiedSkills=verified)


# ---------------------------------------------------------------- experience (total vs relevant)

def _merged(periods: list[tuple[int, int]]) -> int:
    total, reach = 0, None
    for start, stop in sorted(periods):
        if reach is not None and stop <= reach:
            continue
        total += stop - (start if reach is None else max(start, reach))
        reach = stop
    return total


SPECIALIST, CROSS_SECTOR, UNKNOWN_CLASSIFICATION = "SPECIALIST", "CROSS_SECTOR", "UNKNOWN_CLASSIFICATION"
DIRECT_RELEVANCE, PARTIAL_RELEVANCE, UNRELATED, UNKNOWN_RELEVANCE = (
    "DIRECT_RELEVANCE", "PARTIAL_RELEVANCE", "UNRELATED", "UNKNOWN")
_RANK = {DIRECT_RELEVANCE: 3, PARTIAL_RELEVANCE: 2, UNKNOWN_RELEVANCE: 1, UNRELATED: 0}

# Heuristics, NOT validated thresholds (SCORING_METHODOLOGY.md §3a): returned in `method`, covered by boundary tests,
# to be re-tuned once independent labels exist.
RELEVANCE_RULES = {
    "specialist_share": 0.5,          # share of the job's specialist REQUIRED skills named for the skill route to DIRECT
    "min_specialist_named": 2,        # ...and at least this many specialist skills named
    "related_min_strength": 0.5,      # IMPLIES (one hop) to a specialist job skill: partial evidence from this weight
    "transferable_min_strength": 0.4, # SIMILAR: partial evidence from this weight
    "min_description_words": 4,       # fewer distinctive words and no signal -> UNKNOWN, not UNRELATED
}


def skill_class(js: dict[str, Any], job_sector: str) -> str:
    """SPECIALIST (the skill's dictionary sector is the job's), CROSS_SECTOR (no sector = cross-sector skill such as
    Teamwork, or another sector's skill) or UNKNOWN_CLASSIFICATION (the input carries no sector data, or the job has
    no sector). Unknown is never promoted to specialist."""
    if not job_sector or "sector" not in js:
        return UNKNOWN_CLASSIFICATION
    return SPECIALIST if js.get("sector") == job_sector else CROSS_SECTOR


def relevance(entry_text: str, job: dict[str, Any], onto: Ontology,
              cand_skills: list[dict[str, Any]]) -> tuple[str, str]:
    """Relevance of one work entry to the job, from the entry's own non-negated words; sector-neutral rules.

    DIRECT_RELEVANCE needs two independent signals: every distinctive word of the job title AND a specialist skill
    named; or the share of the job's specialist REQUIRED skills (with at least `min_specialist_named`) AND a title
    word. PARTIAL_RELEVANCE: weaker evidence (some title words, a specialist skill, or a candidate skill related to a
    specialist job skill by a strong enough curated IMPLIES / SIMILAR edge; PREREQUISITE and 2-hop paths are not work
    evidence). UNRELATED: a real description without any signal. UNKNOWN: too little description to judge."""
    rules = RELEVANCE_RULES
    affirmed = _affirmed(entry_text)
    text, words = _key(affirmed), _words(affirmed)
    sector = (job.get("sector") or "").strip()
    classes = {js["name"]: skill_class(js, sector) for js in job.get("skills", [])}
    specialist = [n for n, c in classes.items() if c == SPECIALIST]
    required = [js["name"] for js in job.get("skills", [])
                if classes[js["name"]] == SPECIALIST and js.get("requirement") != "PREFERRED"]
    named = [n for n in specialist if _has_phrase(text, n)]
    named_req = [n for n in required if n in named]
    title = _words(job.get("title") or "")
    common = title & words

    if title and common == title and named:
        return DIRECT_RELEVANCE, f"đúng chức danh, nêu {', '.join(named)}"
    if (required and len(named_req) >= rules["specialist_share"] * len(required)
            and len(named) >= rules["min_specialist_named"] and common):
        return DIRECT_RELEVANCE, f"nêu {len(named_req)}/{len(required)} kỹ năng chuyên môn bắt buộc: {', '.join(named_req)}"

    signals = list(named)
    if title and len(common) >= min(2, len(title)):
        signals.append("một phần chức danh")
    for s in cand_skills:
        if not _has_phrase(text, s["name"]):
            continue
        for js_name in specialist:
            strength, path = onto.strength(_key(s["name"]), _key(js_name))
            if (path == "IMPLIES" and strength >= rules["related_min_strength"]) or \
               (path == "SIMILAR" and strength >= rules["transferable_min_strength"]):
                signals.append(f"{s['name']}→{js_name} ({MATCH_TYPE[path]})")
    if not specialist and any(c == UNKNOWN_CLASSIFICATION for c in classes.values()):
        # No sector data: skills cannot be called specialist, so named job skills are only partial evidence.
        signals += [n for n in classes if _has_phrase(text, n)]
    if signals:
        return PARTIAL_RELEVANCE, ", ".join(dict.fromkeys(signals))
    if len(words) < rules["min_description_words"]:
        return UNKNOWN_RELEVANCE, "mô tả quá ngắn để đánh giá"
    return UNRELATED, "không nêu chức danh hay kỹ năng chuyên môn của tin"


def months_by_relevance(entries: list[dict[str, Any]], labels: list[str]) -> dict[str, int]:
    """Each calendar month counted once, under the best label of any entry covering it (two jobs at once)."""
    best: dict[int, int] = {}
    for e, label in zip(entries, labels):
        for m in range(e["start"], e["stop"]):
            best[m] = max(best.get(m, -1), _RANK[label])
    return {label: sum(1 for r in best.values() if r == rank) for label, rank in _RANK.items()}


def _experience(cand: dict[str, Any], job: dict[str, Any], onto: Ontology) -> dict[str, Any]:
    need = int(job.get("experience_months") or 0)
    state = cand.get("experience_state")
    if state is None:  # okf-1 style input (exports, benchmark pairs): only a total, its relevance unknown
        state = "TOTAL_ONLY" if int(cand.get("experience_months") or 0) > 0 else "UNKNOWN"
    entries = cand.get("experience_entries") or []
    totals: dict[str, Any] = {}
    if state == "TOTAL_ONLY":
        have = int(cand["experience_months"])
        if need <= 0:
            return _criterion("experience", NOT_APPLICABLE, reason="Tin không yêu cầu kinh nghiệm", state=state, total=have)
        return _criterion("experience", VERIFY if have >= need else PARTIAL, 0.0, min(1.0, have / need), 0.5,
                          state=state, total=have, relevant=None, need=need,
                          reason=f"Tổng {have} tháng, chưa xác định phần liên quan (yêu cầu {need} tháng)")
    if state == "DATED":
        judged = [relevance(e.get("text") or "", job, onto, cand.get("skills", [])) for e in entries]
        months = months_by_relevance(entries, [label for label, _ in judged])
        totals = {"total": _merged([(e["start"], e["stop"]) for e in entries]),
                  "relevant": months[DIRECT_RELEVANCE], "months": months,
                  # labels and reasons only: the entry text itself is never echoed in the explanation
                  "entries": [{"months": e["stop"] - e["start"], "relevance": label, "reason": why}
                              for e, (label, why) in zip(entries, judged)]}
    elif state == "NONE_DECLARED":
        totals = {"total": 0, "relevant": 0, "months": {k: 0 for k in _RANK}, "entries": []}
    if need <= 0:  # not scored, but total/relevant still feed the domain criterion
        return _criterion("experience", NOT_APPLICABLE, reason="Tin không yêu cầu kinh nghiệm", state=state, **totals)
    if state == "UNDATED":  # a reading problem, not evidence of no experience
        return _criterion("experience", UNKNOWN, state=state, nodata=True,
                          reason=f"CV có mục kinh nghiệm nhưng không đọc được thời gian (yêu cầu {need} tháng)")
    if state == "UNKNOWN":
        return _criterion("experience", UNKNOWN, state=state, nodata=True,
                          reason=f"Chưa đọc được mục kinh nghiệm trong CV, chưa đủ dữ liệu (yêu cầu {need} tháng)")
    if state == "NONE_DECLARED":
        return _criterion("experience", NOT_SATISFIED, 0, 0, 1.0, state=state, need=need, **totals,
                          reason=f"CV ghi chưa có kinh nghiệm làm việc (yêu cầu {need} tháng)")
    m = totals["months"]
    direct, partial, unknown, unrelated = (m[DIRECT_RELEVANCE], m[PARTIAL_RELEVANCE], m[UNKNOWN_RELEVANCE],
                                           m[UNRELATED])
    possible = direct + partial + unknown          # partial is never promoted to direct; it only widens the range
    low, high = min(1.0, direct / need), min(1.0, possible / need)
    if direct >= need:
        status = SATISFIED
    elif possible >= need:
        status = VERIFY
    elif possible > 0:
        status = PARTIAL
    else:
        status = NOT_SATISFIED  # all dated work is unrelated: known, not missing data
    # coverage: share of the months whose relevance could be judged
    coverage = (direct + partial + unrelated) / totals["total"] if totals["total"] else 1.0
    return _criterion("experience", status, low, high, coverage, state=state, need=need, **totals,
                      reason=f"{direct} tháng liên quan trực tiếp, {partial} tháng liên quan một phần, "
                             f"{unknown} tháng chưa đủ mô tả, {unrelated} tháng không liên quan "
                             f"(tổng {totals['total']}, yêu cầu {need})")


# ---------------------------------------------------------------- education (degree + major)

_DEGREE_WORDS = {
    "DOCTORATE": ["tien si", "phd", "ph.d", "doctor of philosophy"],
    "MASTER": ["thac si", "master", "mba", "msc", "m.sc"],
    "BACHELOR": ["cu nhan", "ky su", "bachelor", "engineer", "bac si da khoa", "bac si y khoa", "duoc si dai hoc",
                 "doctor of medicine", "dai hoc", "university"],
    "COLLEGE": ["cao dang", "college", "associate degree"],
    "VOCATIONAL": ["trung cap", "vocational"],
}
_IN_PROGRESS = re.compile(r"\b(sinh vien|dang hoc|nam [1-6]\b|expected|du kien|hien tai|present)\b")


def candidate_degree(education_text: str) -> tuple[str | None, bool]:
    """Highest degree level written in the education section and whether it looks still in progress."""
    text = _key(education_text)
    for level in reversed(DEGREE_ORDER):
        if any(_has_phrase(text, w) for w in _DEGREE_WORDS[level]):
            return level, bool(_IN_PROGRESS.search(text))
    return None, False


def _education(cand: dict[str, Any], quals: list[dict[str, Any]] | None) -> dict[str, Any]:
    if quals is None:
        return _criterion("education", NOT_APPLICABLE, limitation=True,
                          reason="Hệ thống chưa có dữ liệu yêu cầu bằng cấp có cấu trúc cho tin này")
    wanted = [q for q in quals if q["kind"] in ("DEGREE", "MAJOR")]
    if not wanted:
        return _criterion("education", NOT_APPLICABLE, reason="Tin không yêu cầu bằng cấp/chuyên ngành cụ thể")
    text = cand.get("education_text") or ""
    items: list[dict[str, Any]] = []
    for q in wanted:
        weight = WEIGHT_REQUIRED if q["requirement"] == "REQUIRED" else WEIGHT_PREFERRED
        base = {"name": q["name"], "kind": q["kind"], "requirement": q["requirement"]}
        if not text.strip():
            items.append(_item(weight, 0, 0, 0, UNKNOWN, **base, reason="CV không có mục học vấn đọc được"))
            continue
        if q["kind"] == "DEGREE":
            level, ongoing = candidate_degree(text)
            need = DEGREE_ORDER.index(q["name"]) if q["name"] in DEGREE_ORDER else 0
            label = DEGREE_LABEL.get(q["name"], q["name"])
            if level is None:
                items.append(_item(weight, 0, 0, 0, UNKNOWN, **base, reason=f"Chưa nhận ra bằng cấp trong CV (yêu cầu {label})"))
            elif DEGREE_ORDER.index(level) < need:
                items.append(_item(weight, 0, 0, 1, NOT_SATISFIED, **base,
                                   reason=f"CV ghi {DEGREE_LABEL[level]}, thấp hơn yêu cầu {label}"))
            elif ongoing and DEGREE_ORDER.index(level) == need:
                items.append(_item(weight, 0, 1, 1, VERIFY, **base, reason=f"Đang học {DEGREE_LABEL[level]}, chưa tốt nghiệp"))
            else:
                items.append(_item(weight, 1, 1, 1, VERIFY, **base,
                                   reason=f"CV ghi {DEGREE_LABEL[level]} (cần xác minh văn bằng)"))
        else:
            words = _words(q["name"])
            share = len(words & _words(text)) / len(words) if words else 0.0
            if share >= 1.0:
                items.append(_item(weight, 1, 1, 1, VERIFY, **base, reason=f"CV ghi chuyên ngành {q['name']} (cần xác minh)"))
            elif share >= 0.5:
                items.append(_item(weight, 0, 1, 0.5, VERIFY, **base, reason=f"Chuyên ngành gần với {q['name']}, cần xác minh"))
            else:
                items.append(_item(weight, 0, 0, 0, UNKNOWN, **base, reason=f"Chưa thấy chuyên ngành {q['name']} trong CV"))
    majors = [i for i in items if i["kind"] == "MAJOR"]
    if len(majors) > 1:  # any listed major is accepted: keep the best as one requirement
        best = max(majors, key=lambda i: (i["low"], i["high"]))
        best = {**best, "weight": max(i["weight"] for i in majors),
                "requirement": "REQUIRED" if any(i["requirement"] == "REQUIRED" for i in majors) else "PREFERRED"}
        items = [i for i in items if i["kind"] != "MAJOR"] + [best]
    low, high, cov = _aggregate(items)
    # No education section, or no degree/major recognised in it: a reading gap, not evidence of no degree.
    return _criterion("education", _status_of(items, low, high), low, high, cov,
                      "; ".join(i["reason"] for i in items), items, nodata=cov == 0)


# ---------------------------------------------------------------- certification / licence

_CREDENTIAL_MENTION = re.compile(r"chung chi hanh nghe|giay phep hanh nghe|giay phep|chung chi|license|licence|"
                                 r"certificate|certification|certified")


def _certification(cand: dict[str, Any], job: dict[str, Any], quals: list[dict[str, Any]] | None) -> dict[str, Any]:
    wanted = [q for q in quals or [] if q["kind"] in ("CERTIFICATION", "LICENSE")]
    if not wanted:
        mentioned = bool(_CREDENTIAL_MENTION.search(_key(job.get("text") or "")))
        if mentioned:  # in the job text but not as data: cannot be scored and is never assumed met
            return _criterion("certification", VERIFY, scored=False, limitation=True,
                              reason="Mô tả tin có nhắc tới chứng chỉ/giấy phép nhưng chưa khai báo có cấu trúc; "
                                     "không tính điểm, cần nhà tuyển dụng xác minh trực tiếp")
        why = ("Hệ thống chưa có dữ liệu yêu cầu chứng chỉ có cấu trúc" if quals is None
               else "Tin không yêu cầu chứng chỉ/giấy phép")
        return _criterion("certification", NOT_APPLICABLE, reason=why, limitation=quals is None)
    # Negated clauses removed first ("chưa có chứng chỉ IELTS" is not an IELTS certificate); clauses end at a line
    # break, so each line is cleaned on its own before the text is joined.
    text = " ".join(_affirmed((cand.get("certification_text") or "") + "\n" + (cand.get("text") or "")).split())
    items = []
    for q in wanted:
        weight = WEIGHT_REQUIRED if q["requirement"] == "REQUIRED" else WEIGHT_PREFERRED
        base = {"name": q["name"], "kind": q["kind"], "requirement": q["requirement"]}
        words = _words(q["name"])
        found = _has_phrase(text, q["name"]) or (bool(words) and words <= set(text.split()))
        if found:
            items.append(_item(weight, 1, 1, 1, VERIFY, **base, evidenceSource="CV_EXTRACTED",
                               reason=f"CV ghi {q['name']} (chưa xác minh với nơi cấp)"))
        else:
            items.append(_item(weight, 0, 0, 0, UNKNOWN, **base, evidenceSource=None,
                               reason=f"Chưa thấy {q['name']} trong CV"))
    low, high, cov = _aggregate(items)
    return _criterion("certification", _status_of(items, low, high), low, high, cov,
                      "; ".join(i["reason"] for i in items), items)


# ---------------------------------------------------------------- domain

def _domain(cand: dict[str, Any], job: dict[str, Any], quals: list[dict[str, Any]] | None,
            experience: dict[str, Any]) -> dict[str, Any]:
    sector = (job.get("sector") or "").strip()
    field = (job.get("field") or "").strip()
    if not sector and not field:
        return _criterion("domain", NOT_APPLICABLE, reason="Tin không ghi lĩnh vực")
    signals: list[tuple[str, float]] = []
    sectored = [s for s in cand.get("skills", []) if s.get("sector")]
    if sectored:
        inside = sum(1 for s in sectored if s["sector"] == sector)
        signals.append((f"{inside}/{max(len(sectored), MIN_DOMAIN_SKILLS)} kỹ năng chuyên ngành thuộc {sector or field}",
                        inside / max(len(sectored), MIN_DOMAIN_SKILLS)))
    education = _key(cand.get("education_text") or "")
    if education:
        parts = [p for p in re.split(r"\s*[-,/&]\s*", f"{field} - {sector}") if p.strip()]
        majors = [q["name"] for q in quals or [] if q["kind"] == "MAJOR"]
        hit = any(_has_phrase(education, p) for p in parts + majors)
        signals.append(("Học vấn " + ("liên quan" if hit else "chưa thấy liên quan") + f" tới {field}", 1.0 if hit else 0.0))
    total, relevant = experience.get("total"), experience.get("relevant")
    if total and relevant is not None:
        signals.append((f"{relevant}/{total} tháng kinh nghiệm liên quan", relevant / total))
    if not signals:
        return _criterion("domain", UNKNOWN, nodata=True, reason="Chưa đủ dữ liệu về chuyên môn của ứng viên")
    value = sum(v for _, v in signals) / len(signals)
    status = SATISFIED if value >= 0.999 else (NOT_SATISFIED if value == 0 else PARTIAL)
    return _criterion("domain", status, value, value, len(signals) / 3, "; ".join(t for t, _ in signals),
                      signals=[{"label": t, "value": round(v, 4)} for t, v in signals])


# ---------------------------------------------------------------- bonus (okf-2.2)

# Heuristic points, NOT validated weights (SCORING_METHODOLOGY.md §3c): shown in `method` and in every reason.
BONUS_CAP = 0.10
BONUS_POINTS = {"experience_direct": 0.04, "experience_partial": 0.03, "experience_any": 0.01,
                "project_two_skills": 0.03, "project_one_skill": 0.02,
                "certificate_asked": 0.03, "certificate_other": 0.01, "certificate_cap": 0.04}
# Recognised certificates: key -> (label, folded patterns). Language and office/IT certificates Vietnamese employers ask for.
CERTIFICATES = {
    "ielts": ("IELTS", [r"ielts"]), "toeic": ("TOEIC", [r"toeic"]), "toefl": ("TOEFL", [r"toefl"]),
    "jlpt": ("JLPT", [r"jlpt", r"nang luc tieng nhat"]), "hsk": ("HSK", [r"hsk"]), "topik": ("TOPIK", [r"topik"]),
    "mos": ("MOS", [r"mos", r"microsoft office specialist"]), "ic3": ("IC3", [r"ic3"]),
    "vstep": ("VSTEP", [r"vstep"]), "aws": ("AWS Certified", [r"aws certified"]), "ccna": ("CCNA", [r"ccna"]),
    "pmp": ("PMP", [r"pmp"]), "acca": ("ACCA", [r"acca"]), "cfa": ("CFA", [r"cfa"]),
}
_INTERNSHIP = re.compile(r"\b(thuc tap|intern|internship|trainee)\b")


def _found(text: str, patterns: list[str]) -> bool:
    return any(re.search(rf"(?<![a-z0-9]){p}(?![a-z0-9])", text) for p in patterns)


def _bonus(cand: dict[str, Any], job: dict[str, Any], quals: list[dict[str, Any]] | None,
           experience: dict[str, Any]) -> dict[str, Any]:
    """Points added on top of the fit score (0..BONUS_CAP). Each item carries its reason; absent evidence adds 0."""
    p, items = BONUS_POINTS, []
    # 1. Work / internship experience, only when the job does not score experience itself (no double counting).
    if experience["status"] == NOT_APPLICABLE and experience.get("entries"):
        m = experience.get("months") or {}
        kind = "thực tập" if all(_INTERNSHIP.search(_key(e.get("text") or "")) for e in cand.get("experience_entries") or []) \
            else "kinh nghiệm làm việc/thực tập"
        if m.get(DIRECT_RELEVANCE):
            items.append(("experience", p["experience_direct"], f"Có {m[DIRECT_RELEVANCE]} tháng {kind} liên quan trực tiếp"))
        elif m.get(PARTIAL_RELEVANCE):
            items.append(("experience", p["experience_partial"], f"Có {m[PARTIAL_RELEVANCE]} tháng {kind} liên quan một phần"))
        elif experience.get("total"):
            items.append(("experience", p["experience_any"], f"Có {experience['total']} tháng {kind} thực tế"))
    # 2. Projects that use the job's skills (the projects section only, negated clauses removed).
    projects = _key(_affirmed(cand.get("projects_text") or ""))
    if projects:
        used = [js["name"] for js in job.get("skills", []) if _has_phrase(projects, js["name"])]
        if len(used) >= 2:
            items.append(("projects", p["project_two_skills"], f"Dự án trong CV dùng {', '.join(used[:4])}"))
        elif used:
            items.append(("projects", p["project_one_skill"], f"Dự án trong CV dùng {used[0]}"))
    # 3. Recognised certificates written in the CV (negated clauses removed). One the job declares as a structured
    #    requirement is already scored by the certification criterion and is skipped here.
    cv_text = " ".join(_affirmed((cand.get("certification_text") or "") + "\n" + (cand.get("text") or "")).split())
    job_text = _key((job.get("title") or "") + " " + (job.get("text") or ""))
    structured = _key(" ".join(q["name"] for q in quals or [] if q["kind"] in ("CERTIFICATION", "LICENSE")))
    cert_points = 0.0
    for label, patterns in CERTIFICATES.values():
        if not _found(cv_text, patterns) or _found(structured, patterns):
            continue
        asked = _found(job_text, patterns)
        pts = p["certificate_asked"] if asked else p["certificate_other"]
        pts = min(pts, p["certificate_cap"] - cert_points)
        if pts <= 0:
            continue
        cert_points += pts
        items.append(("certificate", pts, f"CV ghi {label}" + (" (tin có nhắc tới)" if asked else "")
                      + ", chưa xác minh với nơi cấp"))
    total = min(BONUS_CAP, sum(pts for _, pts, _ in items))
    return {"points": round(total, 4), "cap": BONUS_CAP,
            "items": [{"kind": k, "points": round(pts, 4), "reason": why} for k, pts, why in items]}


# ---------------------------------------------------------------- eligibility

def _eligibility(reqs: list[dict[str, Any]], criteria: dict[str, dict[str, Any]],
                 cv_readable: bool = True) -> tuple[str, list[str]]:
    not_met, missing, verify = [], [], []
    if not cv_readable:
        missing.append("không đọc được cấu trúc CV (lỗi đọc tệp không phải bằng chứng thiếu năng lực)")
    for r in reqs:
        if r["requirement"] != "REQUIRED":
            continue
        if r["status"] == NOT_SATISFIED or (r["status"] == PARTIAL and r["levelSource"] in VERIFIED_SOURCES
                                            and r["path"] == "direct"):
            not_met.append(f"{r['skill']} ({r['reason']})")
        elif r["status"] == UNKNOWN or r["matchType"] in ("TRANSFERABLE_SKILL", "PREREQUISITE"):
            missing.append(r["skill"] + (f" (chỉ có {r['via']} chuyển đổi được)" if r["via"] else ""))
        elif r["status"] != SATISFIED:
            verify.append(r["skill"])
    exp = criteria["experience"]
    if exp["status"] in (NOT_SATISFIED, PARTIAL):
        not_met.append(exp["reason"])
    elif exp["status"] == UNKNOWN:
        missing.append(exp["reason"])
    elif exp["status"] == VERIFY:
        verify.append(exp["reason"])
    for name in ("education", "certification"):
        c = criteria[name]
        for i in c["items"]:
            if i["requirement"] != "REQUIRED":
                continue
            if i["status"] == NOT_SATISFIED:
                not_met.append(i["reason"])
            elif i["status"] == UNKNOWN:
                missing.append(i["reason"])
            elif i["status"] == VERIFY:
                verify.append(i["reason"])
        if c.get("limitation") and c["status"] == VERIFY:
            verify.append(c["reason"])
    if not_met:
        return "REQUIREMENTS_NOT_MET", ["Chưa đáp ứng: " + "; ".join(not_met)] + (
            ["Chưa có bằng chứng: " + "; ".join(missing)] if missing else [])
    if missing:
        return "INSUFFICIENT_DATA", ["Chưa có bằng chứng cho yêu cầu bắt buộc: " + "; ".join(missing)] + (
            ["Cần xác minh: " + "; ".join(verify)] if verify else [])
    if verify:
        return "VERIFICATION_REQUIRED", ["Cần xác minh: " + "; ".join(verify)]
    return "REQUIREMENTS_MET", []


# ---------------------------------------------------------------- entry point

def match(payload: dict[str, Any]) -> dict[str, Any]:
    cand, job = payload["candidate"], payload["job"]
    onto = Ontology(payload.get("relations") or [])
    candidate = {_key(s["name"]): s for s in cand.get("skills", [])}
    quals = job.get("qualifications")

    reqs = [_skill_requirement(onto, js, candidate) for js in job.get("skills", [])]
    experience = _experience(cand, job, onto)
    criteria = {
        "skills": _skills(reqs),
        "experience": experience,
        "education": _education(cand, quals),
        "certification": _certification(cand, job, quals),
        "domain": _domain(cand, job, quals, experience),
        "assessment": _assessment(reqs),
    }
    readable = cand.get("cv_readable", True) is not False
    if not readable and not candidate and criteria["skills"]["scored"]:
        criteria["skills"]["nodata"] = True  # nothing found because nothing could be read, not because it is absent
    for c in criteria.values():
        if c["nodata"]:  # undetermined, not zero: the whole [0, 1] is possible and nothing is evidenced
            c["low"], c["high"], c["coverage"] = 0.0, 1.0, 0.0
    # Weights are renormalised over APPLICABLE criteria only (NOT_APPLICABLE leaves the denominator). A criterion
    # without data stays in the denominator, so missing data can neither inflate nor sink the score.
    applicable = [c for c in criteria.values() if c["scored"]]
    w_app = sum(CRITERIA_WEIGHTS[c["criterion"]] for c in applicable)
    for c in criteria.values():
        c["weight"] = CRITERIA_WEIGHTS[c["criterion"]]
        c["effectiveWeight"] = round(c["weight"] / w_app, 4) if c["scored"] and w_app else 0.0
        # okf-2.3: no data in the CV is no evidence, so it earns nothing in the fit score (it used to count as 50%: a CV
        # whose experience could not be read got half the experience points). The range keeps [0, 1] to show what
        # adding the missing section could reach, and eligibility still reports the requirement as not evidenced.
        c["provisional"] = (c["low"] if c["nodata"]
                            else round(c["low"] + UNVERIFIED_PRIOR * (c["high"] - c["low"]), 4))
        c["contribution"] = round(c["effectiveWeight"] * c["provisional"], 4)
    share = {c["criterion"]: (c["weight"] / w_app if w_app else 0.0) for c in applicable}
    low = sum(share[c["criterion"]] * c["low"] for c in applicable)
    high = sum(share[c["criterion"]] * c["high"] for c in applicable)
    coverage = sum(share[c["criterion"]] * c["coverage"] for c in applicable)
    # Professional Fit Score: every applicable criterion at its provisional value, so low <= fit <= high.
    provisional = sum(share[c["criterion"]] * c["provisional"] for c in applicable)
    # Observed Evidence Score: the same, renormalised over criteria that have data. Information only, never used
    # to rank (it would reward a CV that shows less).
    observed_w = sum(CRITERIA_WEIGHTS[c["criterion"]] for c in applicable if not c["nodata"])
    observed = (sum(CRITERIA_WEIGHTS[c["criterion"]] * c["provisional"] for c in applicable if not c["nodata"])
                / observed_w) if observed_w else None
    bonus = _bonus(cand, job, quals, experience)
    eligibility, reasons = _eligibility(reqs, criteria, readable)
    if not readable or coverage < SUFFICIENCY[0]:
        sufficiency = "INSUFFICIENT"   # the UI shows "not enough data", not a percentage
    elif coverage < SUFFICIENCY[1]:
        sufficiency = "LIMITED"
    else:
        sufficiency = "SUFFICIENT"

    evidenced = [r for r in reqs if r["via"]]
    conf_den = sum(r["weight"] for r in evidenced)
    conf_num = sum(r["weight"] * CONFIDENCE[r["levelSource"]] * (1.0 if r["path"] == "direct" else 0.8)
                   for r in evidenced)
    factors = [{"type": "skill" if r["via"] else "skill_missing", "label": f"{r['skill']}: {r['reason']}",
                "value": round(r["low"] + UNVERIFIED_PRIOR * (r["high"] - r["low"]), 4), "low": r["low"],
                "high": r["high"], "status": r["status"], "matchType": r["matchType"], "skill": r["skill"],
                "via": r["via"], "path": r["path"], "levelSource": r["levelSource"],
                "requiredLevel": r["requiredLevel"], "requirement": r["requirement"]} for r in reqs]
    factors += [{"type": c["criterion"], "label": c["reason"], "value": c["provisional"], "status": c["status"]}
                for c in criteria.values() if c["criterion"] != "skills"]
    factors += [{"type": "bonus", "label": f"+{round(i['points'] * 100)} điểm: {i['reason']}", "value": i["points"],
                 "status": "BONUS"} for i in bonus["items"]]
    plus = bonus["points"]
    limitations = [c["reason"] for c in criteria.values() if c.get("limitation")]
    return {
        "score": round(max(0.0, min(1.0, provisional + plus)), 4),  # Professional Fit Score + bonus (ranking)
        "scale_max": 1.0,
        "score_low": round(min(1.0, low + plus), 4),
        "score_high": round(min(1.0, high + plus), 4),
        "base_score": round(max(0.0, min(1.0, provisional)), 4),   # before the bonus
        "bonus": bonus,
        "observed_score": round(observed, 4) if observed is not None else None,
        "evidence_coverage": round(coverage, 4),
        "data_sufficiency": sufficiency,
        "eligibility": eligibility,
        "eligibility_reasons": reasons,
        "criteria": list(criteria.values()),
        "limitations": limitations,
        "method": {"weights": CRITERIA_WEIGHTS, "presenceShare": PRESENCE_SHARE, "unverifiedPrior": UNVERIFIED_PRIOR,
                   "requiredWeight": WEIGHT_REQUIRED, "preferredWeight": WEIGHT_PREFERRED,
                   "relevanceRules": RELEVANCE_RULES, "bonusPoints": BONUS_POINTS, "bonusCap": BONUS_CAP},
        # Compatibility lists (okf-1.x consumers). The status of each requirement is in criteria[skills].items.
        "matched_skills": [r["skill"] for r in reqs if r["matchType"] in ("EXACT_MATCH", "ALIAS_MATCH")
                           and r["status"] != NOT_SATISFIED],
        "partial_skills": [r["skill"] for r in reqs if r["matchType"] in
                           ("RELATED_SKILL", "TRANSFERABLE_SKILL", "PREREQUISITE")],
        "missing_skills": [r["skill"] for r in reqs if r["status"] in (UNKNOWN, NOT_SATISFIED)],
        "unverified_skills": [r["skill"] for r in reqs if r["status"] == VERIFY and r["path"] == "direct"],
        "factors": factors,
        "confidence": round(conf_num / conf_den, 3) if conf_den else 0.3,
        "version": VERSION,
    }
