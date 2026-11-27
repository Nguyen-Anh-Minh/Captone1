"""
LEGACY okf-1.1.0, kept unchanged ONLY so `python -m okf.eval` can compare it with the current engine
(docs/evaluation/MATCHING_BENCHMARK.md). Never called by the platform.

OKF — Ontology-based Knowledge Framework (docs/VERIFIED_HIRING_PLAN.md §3).

Scores how well a candidate fits a job from:
  1. skill evidence through the skill ontology (direct > IMPLIES (up to 2 hops) > SIMILAR > PREREQUISITE),
  2. the candidate's level against the job's minimum, where an ASSESSED level counts fully, a DECLARED level less,
     and a skill only present in the CV is taken as level 2 with low confidence,
  3. REQUIRED vs PREFERRED weights, with a penalty per missing REQUIRED skill (extra skills cannot buy it back),
  4. small experience and field components.

Pure and deterministic: no I/O, no LLM, same input -> same output. Input/output follow app/adapters/okf/contract.py,
so the platform calls it through the OKF Adapter (OKF_MODE=python, OKF_PYTHON_ENTRY=okf.engine:match).
"""
from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from typing import Any

VERSION = "okf-1.1.0"  # 1.1: unreviewed AI banks count less than verified levels

WEIGHT_REQUIRED = 1.0
WEIGHT_PREFERRED = 0.4
MISSING_REQUIRED_PENALTY = 0.12
MAX_PENALTY = 0.36
SHARE_SKILLS, SHARE_EXPERIENCE, SHARE_FIELD = 0.8, 0.1, 0.1
CV_ONLY_LEVEL = 2                      # a skill named in the CV without any level
CONFIDENCE = {"ASSESSED": 1.0, "ASSESSED_UNREVIEWED": 0.8, "DECLARED": 0.6, "CV": 0.4}
MATCHED_AT = 0.5                       # credit from which a job skill counts as matched
SOURCE_LABEL = {"ASSESSED": "đã xác thực", "ASSESSED_UNREVIEWED": "đã đánh giá (bộ câu chưa duyệt)",
                "DECLARED": "tự khai", "CV": "có trong CV"}


def _key(name: str) -> str:
    text = unicodedata.normalize("NFD", name.replace("Đ", "D").replace("đ", "d"))
    return "".join(c for c in text if unicodedata.category(c) != "Mn").lower().strip()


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
        """Best evidence that knowing `have` gives for `want`."""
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


def _level(skill: dict[str, Any]) -> tuple[int, str]:
    """(level, source). An assessed level 0 is a real result (below level 1), not "unknown"."""
    level = skill.get("proficiency")
    source = skill.get("level_source") or ("DECLARED" if level is not None else "CV")
    if source == "CV" or level is None:
        return CV_ONLY_LEVEL, "CV"
    return int(level), source


def level_fit(level: int, need: int) -> float:
    """1 at or above the required level; falls off faster than linearly below it (level 1 of 2 -> 0.35)."""
    if level >= need:
        return 1.0
    if level <= 0:
        return 0.0
    return max(0.2, (level / need) ** 1.5)


def _fold_words(text: str) -> set[str]:
    return {w for w in _key(text).replace("-", " ").replace("/", " ").split() if len(w) > 2}


def match(payload: dict[str, Any]) -> dict[str, Any]:
    cand_in, job_in = payload["candidate"], payload["job"]
    onto = Ontology(payload.get("relations") or [])
    candidate = {_key(s["name"]): s for s in cand_in.get("skills", [])}
    job_skills = job_in.get("skills", [])

    factors: list[dict[str, Any]] = []
    matched: list[str] = []
    missing: list[str] = []
    total_w = gained = 0.0
    conf_num = conf_den = 0.0
    missing_required = 0

    for js in job_skills:
        required = js.get("requirement") != "PREFERRED"
        weight = WEIGHT_REQUIRED if required else WEIGHT_PREFERRED
        need = int(js.get("min_level") or (2 if required else 1))
        total_w += weight
        ev = _evidence(onto, js["name"], candidate)
        if not ev.via:
            missing.append(js["name"])
            missing_required += required
            factors.append({"type": "skill_missing", "label": f"{js['name']}: thiếu"
                            + (" (bắt buộc)" if required else " (ưu tiên)"), "value": 0, "skill": js["name"],
                            "requirement": "REQUIRED" if required else "PREFERRED"})
            continue
        level, source = _level(candidate[_key(ev.via)])
        if ev.path != "direct" and level > 0:
            level = max(1, level - 1)  # knowledge carried over by a relation is one level lower
        credit = round(ev.strength * level_fit(level, need), 4)
        gained += weight * credit
        confidence = CONFIDENCE[source] * (1.0 if ev.path == "direct" else 0.8)
        conf_num += weight * confidence
        conf_den += weight
        if credit >= MATCHED_AT:
            matched.append(js["name"])
        else:
            missing.append(js["name"])
            missing_required += required
        how = "" if ev.path == "direct" else f" (suy ra từ {ev.via}, {ev.path})"
        factors.append({
            "type": "skill", "label": f"{js['name']}: level {level} {SOURCE_LABEL[source]} / yêu cầu {need}{how}",
            "value": credit, "skill": js["name"], "via": ev.via, "path": ev.path, "level": level,
            "levelSource": source, "requiredLevel": need, "requirement": "REQUIRED" if required else "PREFERRED",
        })

    skills_score = gained / total_w if total_w else 0.0

    need_months = int(job_in.get("experience_months") or 0)
    have_months = int(cand_in.get("experience_months") or 0)
    experience = 1.0 if need_months <= 0 else min(1.0, have_months / need_months)
    factors.append({"type": "experience", "label": f"Kinh nghiệm {have_months}/{need_months} tháng"
                    if need_months else "Không yêu cầu kinh nghiệm", "value": round(experience, 4)})

    field_words = _fold_words(job_in.get("field") or "")
    cand_words = _fold_words(" ".join([cand_in.get("text") or "",
                                       " ".join(str(e) for e in cand_in.get("education") or [])]))
    field = 1.0 if not field_words else (1.0 if field_words & cand_words else 0.5)
    factors.append({"type": "field", "label": "Ngành học/lĩnh vực phù hợp" if field == 1.0
                    else f"Chưa thấy liên quan tới lĩnh vực {job_in.get('field')}", "value": field})

    penalty = min(MAX_PENALTY, MISSING_REQUIRED_PENALTY * missing_required)
    if penalty:
        factors.append({"type": "penalty", "label": f"Thiếu {missing_required} kỹ năng bắt buộc", "value": -penalty})

    score = SHARE_SKILLS * skills_score + SHARE_EXPERIENCE * experience + SHARE_FIELD * field - penalty
    if not job_skills:
        score = SHARE_EXPERIENCE * experience + SHARE_FIELD * field
    confidence = round(conf_num / conf_den, 3) if conf_den else 0.3

    return {
        "score": round(max(0.0, min(1.0, score)), 4),
        "scale_max": 1.0,
        "matched_skills": matched,
        "missing_skills": missing,
        "factors": factors,
        "confidence": confidence,
        "version": VERSION,
    }
