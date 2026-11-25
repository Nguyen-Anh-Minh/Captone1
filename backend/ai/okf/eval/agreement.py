"""
Agreement between two labellers on the pairs both scored (docs/VERIFIED_HIRING_PLAN.md §4).

python -m okf.eval.agreement labels.csv labels_second.csv

Reports Spearman between the two, exact agreement and agreement within ±1. When two people disagree a lot, the
labels themselves are noisy and no model can be expected to beat that level.
"""
from __future__ import annotations

import csv
import json
import sys

from okf.eval.metrics import spearman


def load(path: str) -> dict[str, float]:
    with open(path, encoding="utf-8-sig") as f:
        return {r["pair_id"]: float(r["score"]) for r in csv.DictReader(f) if r.get("score")}


def main(a: str, b: str) -> dict:
    x, y = load(a), load(b)
    common = sorted(set(x) & set(y))
    if not common:
        return {"pairs": 0}
    xs, ys = [x[p] for p in common], [y[p] for p in common]
    return {
        "pairs": len(common),
        "spearman": spearman(xs, ys),
        "exact": round(sum(p == q for p, q in zip(xs, ys)) / len(common), 3),
        "within_1": round(sum(abs(p - q) <= 1 for p, q in zip(xs, ys)) / len(common), 3),
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    print(json.dumps(main(sys.argv[1], sys.argv[2]), indent=2))
