"""ADR-0003: the AI Service reads Core-owned data only through the v_ai_* views (migration 0018).

Fails when a query in app/ names a Core table directly, so a new query cannot silently re-couple the two services.
"""
from __future__ import annotations

import pathlib
import re

APP = pathlib.Path(__file__).resolve().parents[1] / "app"
# Tables the AI Service owns or writes (pipeline columns of cv_versions included), plus the read-contract views.
ALLOWED = {"cv_versions", "cv_skills", "match_results", "ai_activity_logs"}
# SQL keywords are written in upper case in this code base; prose "from"/"into" in docstrings is not matched.
TABLE = re.compile(r"\b(?:FROM|JOIN|(?<!KEY )UPDATE|INTO)\s+`?([a-z_][a-z0-9_]*)")
SQL_WORDS = {"select", "the", "a", "an", "dual"}


def sql_tables() -> dict[str, set[str]]:
    found: dict[str, set[str]] = {}
    for path in APP.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        for name in TABLE.findall(text):
            if name in SQL_WORDS or name.startswith("v_ai_") or name in ALLOWED:
                continue
            found.setdefault(name, set()).add(str(path.relative_to(APP)))
    return found


def test_ai_reads_core_data_only_through_views():
    offenders = sql_tables()
    assert offenders == {}, f"Core tables read directly (use a v_ai_* view, migration 0018): {offenders}"

