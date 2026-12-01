"""Skill normalization (Design §3.3): pure SkillDictionary (unit-testable) and a cached loader."""
from __future__ import annotations

import re
import time
import unicodedata
from dataclasses import dataclass, field

from ..repositories import skill_repository

try:  # optional fuzzy fallback
    from rapidfuzz import fuzz, process
except ImportError:  # pragma: no cover
    fuzz = process = None

_KEEP = re.compile(r"[^a-z0-9+#. ]")
# A dot that ends a sentence or a list item ("... Docker. Then", "SQL.") is punctuation, not part of
# a token like "Node.js" / ".NET" / "Vue.js".
_SENTENCE_DOT = re.compile(r"\.(?=\s|$)")


def fold(raw: str) -> str:
    """Lower-case and strip Vietnamese/Latin diacritics: "Kĩ năng" / "Kỹ năng" -> "ki nang" / "ky nang".

    PDF text may come NFC or NFD (letter + combining marks); folding makes both compare equal.
    """
    decomposed = unicodedata.normalize("NFKD", raw.lower().replace("đ", "d").replace("Đ", "d"))
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def clean(raw: str) -> str:
    """Fold diacritics, lower-case, keep + # . (C++, C#, Node.js, .NET), collapse spaces.

    Only trailing dots are dropped: a leading dot belongs to ".NET".
    """
    s = _KEEP.sub(" ", fold(raw))
    return re.sub(r"\s+", " ", s).strip().rstrip(" .")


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

    def keys_of(self, skill_id: int) -> list[str]:
        """Every cleaned key (canonical name and registered aliases) of one skill. The reverse index is built once
        per dictionary instance (the dictionary is immutable once loaded)."""
        if not hasattr(self, "_keys_of"):
            index: dict[int, list[str]] = {}
            for key, sid in self.by_key.items():
                index.setdefault(sid, []).append(key)
            self._keys_of = index
        return self._keys_of.get(skill_id, [])

    @property
    def fingerprint(self) -> str:
        """Changes whenever a skill or alias is added or removed. Stored with each parse so an identical re-upload
        reuses the old parse only if it was made with the same dictionary (ADR-0008: new sectors must be picked up)."""
        return f"{len(self.names)}:{len(self.by_key)}:{max(self.names, default=0)}"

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

    def find_in_text(self, text: str, min_key_len: int = 1) -> dict[int, str]:
        """Exact dictionary scan of free text (used for JD/CV skill extraction without an LLM).

        min_key_len skips very short keys ("js", "ts", "ml", "c", "r", "go"), which give false
        positives in prose; callers allow them only where a skill list is expected.
        Longest key wins: "SQL Server" / "React Native" do not also count as "SQL" / "React".
        """
        padded = f" {_SENTENCE_DOT.sub(' ', clean(text))} "
        found: dict[int, str] = {}
        for key in sorted(self.by_key, key=len, reverse=True):
            if len(key) < min_key_len:
                continue
            pattern = re.compile(rf"(?<= ){re.escape(key)}(?= )")
            if not pattern.search(padded):
                continue
            found.setdefault(self.by_key[key], key)
            padded = pattern.sub("\0", padded)  # the matched words are consumed by the longer skill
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
