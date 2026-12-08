"""Candidate side of the OKF input, built only from the PII-masked CV copy (CV_PIPELINE_PLAN S1).

Pure: the caller (MatchingService) loads the data and masks older CVs; this module never sees anything else.
What leaves it goes to OKF, the match cache and the export tool, so it must never contain the raw CV:
  * text / education_text / certification_text / experience_entries[].text come from masked sections only
    (header, personal details and references are dropped by mask_sections),
  * the CV line a skill was found in (`evidence`) is read here to tell an alias match and then dropped.
"""
from __future__ import annotations

import re
from typing import Any

from .cv_parser import experience_entries
from .skill_normalizer import _SENTENCE_DOT, SkillDictionary, clean, fold

# The CV itself says the candidate has no work experience yet (fresh graduates often write it). The statement has to
# end there (punctuation, end of line or a contrast word): "chưa có kinh nghiệm Java" is about one skill, not about
# having no work experience at all.
_NO_EXPERIENCE = re.compile(
    r"\b(?:chua co|khong co|chua tung co) kinh nghiem(?: lam viec| thuc te| di lam)?(?: nao)?"
    r"(?=\s*(?:[.,;:!?)]|$|nhung\b|but\b))"
    r"|\bno (?:work |professional )?experience(?: yet)?(?=\s*(?:[.,;:!?)]|$|but\b))", re.M)


def alias_used(name: str, evidence: str | None, dictionary: SkillDictionary) -> bool:
    """True when the dictionary found this skill in its CV line through one of its registered aliases ("JS" for
    JavaScript), not through its canonical name. Decided by the skill dictionary (skills + skill_aliases), so an
    unregistered spelling is never called an alias. Unknown (no line, skill not in the dictionary) -> False."""
    canonical = clean(name)
    skill_id = dictionary.by_key.get(canonical)
    if not evidence or skill_id is None:
        return False
    # Only this skill's own keys are checked (not a scan of the whole dictionary per skill and job, which made the
    # first "Việc phù hợp" request exceed Core's 30 s timeout).
    padded = f" {_SENTENCE_DOT.sub(' ', clean(evidence))} "

    def present(key: str) -> bool:
        return re.search(rf"(?<= ){re.escape(key)}(?= )", padded) is not None

    if present(canonical):
        return False
    return any(present(k) for k in dictionary.keys_of(skill_id) if k != canonical)


def experience_state(masked: dict[str, str], entries: list[dict[str, Any]]) -> str:
    """DATED | NONE_DECLARED | UNDATED | UNKNOWN (app/adapters/okf/contract.py). A missing or unrecognised section is
    UNKNOWN, never "no experience": only the CV's own words make NONE_DECLARED."""
    if entries:
        return "DATED"
    if _NO_EXPERIENCE.search(fold(masked.get("experience", "") + "\n" + masked.get("summary", ""))):
        return "NONE_DECLARED"
    if masked.get("experience", "").strip():
        return "UNDATED"
    return "UNKNOWN"


def candidate_features(masked: dict[str, str], fallback_text: str, parsed: dict[str, Any],
                       cv_skills: list[dict[str, Any]], dictionary: SkillDictionary) -> dict[str, Any]:
    """`masked`: masked sections (no private ones). `fallback_text`: masked full text, used only when no section
    could be read (e.g. a multi-column PDF parsed before PARSER_VERSION 2)."""
    skills = []
    for s in cv_skills:
        item = {k: v for k, v in s.items() if k != "evidence"}
        item["alias"] = alias_used(s["name"], s.get("evidence"), dictionary)
        skills.append(item)
    entries = experience_entries(masked.get("experience", ""))
    structure = parsed.get("structure")
    readable = bool(masked) and (structure is None or bool(structure.get("sections_found")))
    return {
        "skills": skills,
        "experience_months": parsed.get("experience_months", 0),
        "experience_state": experience_state(masked, entries),
        "experience_entries": entries,
        "cv_readable": readable,
        "education": [],  # structured education is not extracted yet; education_text carries the evidence
        "education_text": masked.get("education", ""),
        "certification_text": masked.get("certifications", ""),
        "projects_text": masked.get("projects", ""),
        "text": "\n".join(masked.values()) if masked else fallback_text,
    }
