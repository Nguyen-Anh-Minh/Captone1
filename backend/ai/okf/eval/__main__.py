"""
python -m okf.eval LABELS_CSV PAIRS_JSONL [--split test|tune|all] [--min-spearman 0.5]

LABELS_CSV  columns: pair_id, job_id, cv_id, split (tune|test), score (1-5), reason
PAIRS_JSONL one line per pair: {"pair_id": "...", "input": <OKF input as sent by the platform>}
            (exported from the running system by app/tools/export_okf_pairs.py)

Prints Spearman and precision@2 for OKF and for a skill-overlap baseline (the old development stub).
Exit code 1 when OKF's Spearman is below --min-spearman: CI uses it so OKF cannot silently get worse.
"""
from __future__ import annotations

import argparse
import csv
import json
import sys

from okf import legacy_v1
from okf.engine import VERSION, match
from okf.eval.metrics import precision_at_k, spearman


def overlap_baseline(payload: dict) -> float:
    have = {s["name"].lower() for s in payload["candidate"]["skills"]}
    want = payload["job"]["skills"]
    return sum(1 for s in want if s["name"].lower() in have) / len(want) if want else 0.0


def evaluate(labels: list[dict], pairs: dict[str, dict], split: str) -> dict:
    rows = []
    for lab in labels:
        if split != "all" and lab.get("split", "test") != split:
            continue
        payload = pairs.get(lab["pair_id"])
        if payload is None or not lab.get("score"):
            continue
        rows.append({"pair_id": lab["pair_id"], "job_id": lab["job_id"], "human": float(lab["score"]),
                     "okf": match(payload)["score"], "legacy_v1": legacy_v1.match(payload)["score"],
                     "baseline": overlap_baseline(payload)})
    human = [r["human"] for r in rows]
    report = {"version": VERSION, "legacy_version": legacy_v1.VERSION, "pairs": len(rows)}
    for name in ("okf", "legacy_v1", "baseline"):
        report[name] = {
            "spearman": spearman([r[name] for r in rows], human),
            "precision@2": precision_at_k([{**r, "model": r[name]} for r in rows]),
        }
    return report


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m okf.eval")
    p.add_argument("labels")
    p.add_argument("pairs")
    p.add_argument("--split", default="test", choices=["test", "tune", "all"])
    p.add_argument("--min-spearman", type=float, default=None)
    args = p.parse_args(argv)
    with open(args.labels, encoding="utf-8-sig") as f:
        labels = list(csv.DictReader(f))
    with open(args.pairs, encoding="utf-8-sig") as f:
        pairs = {(d := json.loads(line))["pair_id"]: d["input"] for line in f if line.strip()}
    report = evaluate(labels, pairs, args.split)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    okf_rho = report["okf"]["spearman"]
    if args.min_spearman is not None and (okf_rho is None or okf_rho < args.min_spearman):
        print(f"OKF Spearman {okf_rho} is below {args.min_spearman}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
