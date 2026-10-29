"""Skill normalization (Design §3.3): pure SkillDictionary (unit-testable) and a cached loader."""
from __future__ import annotations

import re
import time
from dataclasses import dataclass, field

from ..repositories import skill_repository

try:  # optional fuzzy fallback
    from rapidfuzz import fuzz, process
except ImportError:  # pragma: no cover
    fuzz = process = None

_KEEP = re.compile(r"[^a-z0-9+#. ]")


def clean(raw: str) -> str:
    """Lower-case, keep + # . (C++, C#, Node.js), collapse spaces."""
    s = _KEEP.sub(" ", raw.lower())
    return re.sub(r"\s+", " ", s).strip(" .")


@dataclass
class SkillDictionary:
    """In-memory map: cleaned alias/canonical name -> skill_id."""
    by_key: dict[str, int] = field(default_factory=dict)
    names: dict[int, str] = field(default_factory=dict)
    fuzzy_threshold: int = 92

    @classmethod
    def from_rows(cls, skills: list[tuple[int, str]], aliases: list[tuple[int, str]]) -> "SkillDictionary":
        d = cls()
        for sid, name in skills:
            d.names[sid] = name
            d.by_key[clean(name)] = sid
        for sid, alias in aliases:
            d.by_key.setdefault(clean(alias), sid)
        return d

    def normalize(self, raw: str) -> int | None:
        """Return canonical skill_id, or None (UNRESOLVED). Never merges an ambiguous match."""
        key = clean(raw)
        if not key:
            return None
        if key in self.by_key:
            return self.by_key[key]
        if process is None:
            return None
        hits = process.extract(key, self.by_key.keys(), scorer=fuzz.ratio, score_cutoff=self.fuzzy_threshold, limit=3)
        ids = {self.by_key[h[0]] for h in hits}
        return ids.pop() if len(ids) == 1 else None

    def find_in_text(self, text: str) -> dict[int, str]:
        """Exact dictionary scan of free text (used for JD/CV skill extraction without an LLM)."""
        padded = f" {clean(text)} "
        found: dict[int, str] = {}
        for key, sid in self.by_key.items():
            if f" {key} " in padded and sid not in found:
                found[sid] = key
        return found


_dict: SkillDictionary | None = None
_dict_loaded = 0.0
_DICT_TTL_SECONDS = 600


async def skill_dictionary() -> SkillDictionary:
    """Cached dictionary, refreshed every 10 minutes (Design §3.3)."""
    global _dict, _dict_loaded
    if _dict is None or time.time() - _dict_loaded > _DICT_TTL_SECONDS:
        _dict = SkillDictionary.from_rows(await skill_repository.active_skills(), await skill_repository.aliases())
        _dict_loaded = time.time()
    return _dict
