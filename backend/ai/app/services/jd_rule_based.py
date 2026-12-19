"""Skill suggestions for a job description WITHOUT an LLM: a dictionary scan of the job text (same dictionary and
scanner as CV parsing). Used when the LLM is not configured or fails, so "Phân tích bằng AI" always answers.
A line that says "ưu tiên / lợi thế / nice to have / preferred / plus" marks its skills PREFERRED; others REQUIRED."""
from __future__ import annotations

import re

from .skill_normalizer import SkillDictionary

PREFERRED = re.compile(r"ưu tiên|lợi thế|uu tien|loi the|nice to have|preferred|is a plus|\bplus\b|điểm cộng|diem cong", re.I)
MIN_KEY_LEN = 3  # "go", "c", "r", "js" give false positives in prose; their long aliases still match
MAX_SKILLS = 15


def suggest(dictionary: SkillDictionary, title: str, description: str, requirements: str) -> list[dict]:
    found: dict[int, dict] = {}
    lines = [l for part in (title, requirements, description) for l in re.split(r"[\n;•]+", part or "") if l.strip()]
    for line in lines:
        preferred = bool(PREFERRED.search(line))
        for skill_id, key in dictionary.find_in_text(line, min_key_len=MIN_KEY_LEN).items():
            if skill_id in found:
                if not preferred:
                    found[skill_id]["requirement"] = "REQUIRED"  # required anywhere wins
                continue
            found[skill_id] = {
                "skillId": skill_id, "name": dictionary.names[skill_id], "requirement": "PREFERRED" if preferred else "REQUIRED",
                "minLevel": None, "reason": f'Có trong tin: "{key}"' + (" (dòng ghi ưu tiên/lợi thế)" if preferred else ""),
            }
            if len(found) >= MAX_SKILLS:
                return list(found.values())
    return list(found.values())
