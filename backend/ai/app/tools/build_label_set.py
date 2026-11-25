"""
Build a blind labelling set for OKF evaluation (docs/VERIFIED_HIRING_PLAN.md §4).

Picks (CV version, job) pairs from the running system — latest parsed version of each CV × open jobs — spread over
low / partial / high skill overlap so the set is not all "good matches". Overlap uses plain skill names, never OKF,
so the choice of pairs does not favour OKF. Jobs are split half "tune" (weights may be adjusted on them) and half
"test" (reported only), by job so the two halves never share a job.

The output JSON is what the labeller sees in okf/eval/label-tool.html: job text and skills, the CV's masked text and
skills with their level source. It never contains an OKF score.

PowerShell, from the repo root (the stack must be running):
  docker compose exec -T ai python -m app.tools.build_label_set --limit 60 `
    | Out-File -Encoding utf8 backend/ai/okf/eval/label_sheet.json
"""
from __future__ import annotations

import argparse
import asyncio
import json
import random
import sys
from datetime import datetime, timezone
from typing import Any

from ..repositories import cv_repository, job_repository
from ..repositories.database import fetch, loads_json

MAX_SECTION_CHARS = 1500
RUBRIC = {
    "5": "Rất phù hợp: đủ mọi kỹ năng bắt buộc ở mức yêu cầu, có thể mời phỏng vấn ngay",
    "4": "Phù hợp: thiếu nhỏ (một kỹ năng ưu tiên, hoặc level thấp hơn một chút)",
    "3": "Phù hợp một phần: có khoảng một nửa kỹ năng bắt buộc, cần đào tạo thêm",
    "2": "Ít phù hợp: chỉ có vài kỹ năng liên quan",
    "1": "Không phù hợp",
}


def overlap(cv_skills: set[str], job_skills: list[dict[str, Any]]) -> float:
    names = [s["name"].lower() for s in job_skills]
    return sum(1 for n in names if n in cv_skills) / len(names) if names else 0.0


def bucket(x: float) -> str:
    return "low" if x == 0 else "high" if x >= 0.5 else "partial"


async def candidates() -> list[dict[str, Any]]:
    rows = await fetch(
        """SELECT v.id, v.parsed_data FROM cv_versions v
             JOIN (SELECT cv_id, MAX(version_no) AS n FROM cv_versions
                    WHERE parse_status = 'PARSED' AND purged_at IS NULL GROUP BY cv_id) last
               ON last.cv_id = v.cv_id AND last.n = v.version_no""")
    out = []
    for r in rows:
        parsed = loads_json(r["parsed_data"]) or {}
        skills = await cv_repository.match_skills(r["id"])
        if not skills:
            continue
        masked = parsed.get("masked") or {}
        out.append({
            "cv_id": r["id"],
            "skills": [{"name": s["name"], "level": s["proficiency"], "level_source": s["level_source"]} for s in skills],
            "experience_months": parsed.get("experience_months", 0),
            "sections": {k: str(v)[:MAX_SECTION_CHARS] for k, v in masked.items()},
        })
    return out


async def jobs() -> list[dict[str, Any]]:
    rows = await fetch("SELECT id, title, field, description, requirements, experience_months FROM v_ai_open_jobs")
    out = []
    for r in rows:
        skills = [dict(s) for s in await job_repository.skills(r["id"])]
        if skills:
            out.append({**{k: r[k] for k in ("title", "field", "description", "requirements", "experience_months")},
                        "job_id": r["id"], "skills": skills})
    return out


def pick(cvs: list[dict[str, Any]], js: list[dict[str, Any]], limit: int, per_job: int, rnd: random.Random):
    js = sorted(js, key=lambda j: -len(j["skills"]))[: max(1, -(-limit // per_job))]
    pairs = []
    for i, job in enumerate(js):
        groups: dict[str, list[dict[str, Any]]] = {"low": [], "partial": [], "high": []}
        for cv in cvs:
            groups[bucket(overlap({s["name"].lower() for s in cv["skills"]}, job["skills"]))].append(cv)
        for g in groups.values():
            rnd.shuffle(g)
        chosen: list[dict[str, Any]] = []
        while len(chosen) < per_job and any(groups.values()):
            for name in ("high", "partial", "low"):  # round robin keeps the spread
                if groups[name] and len(chosen) < per_job:
                    chosen.append(groups[name].pop())
        split = "tune" if i % 2 == 0 else "test"
        pairs += [{"job": job, "cv": cv, "split": split} for cv in chosen]
    return pairs[:limit]


async def build(limit: int, per_job: int, seed: int) -> dict[str, Any]:
    rnd = random.Random(seed)
    cvs, js = await candidates(), await jobs()
    if not cvs or not js:
        raise SystemExit(f"Cần CV đã phân tích và tin đang mở có kỹ năng (đang có {len(cvs)} CV, {len(js)} tin).")
    pairs = pick(cvs, js, limit, per_job, rnd)
    rnd.shuffle(pairs)  # the labeller should not see pairs grouped by job or by overlap
    items = []
    for n, p in enumerate(pairs, 1):
        job, cv = p["job"], p["cv"]
        items.append({
            "pair_id": f"p{n:03d}", "job_id": job["job_id"], "cv_id": cv["cv_id"], "split": p["split"],
            "job": {k: job[k] for k in ("title", "field", "description", "requirements", "experience_months", "skills")},
            "cv": {k: cv[k] for k in ("skills", "experience_months", "sections")},
        })
    return {"generatedAt": datetime.now(timezone.utc).isoformat(), "seed": seed, "rubric": RUBRIC,
            "stats": {"cvs": len(cvs), "jobs": len({i["job_id"] for i in items}), "pairs": len(items)}, "pairs": items}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(prog="python -m app.tools.build_label_set")
    ap.add_argument("--limit", type=int, default=60)
    ap.add_argument("--per-job", type=int, default=8)
    ap.add_argument("--seed", type=int, default=2026)
    a = ap.parse_args()
    sheet = asyncio.run(build(a.limit, a.per_job, a.seed))
    sys.stdout.write(json.dumps(sheet, ensure_ascii=False, default=str))
    print(f"\n{sheet['stats']}", file=sys.stderr)
