"""Rank metrics without numpy/scipy (the AI image does not need them)."""
from __future__ import annotations

from collections import defaultdict
from math import sqrt


def _ranks(values: list[float]) -> list[float]:
    """Average ranks (1-based); ties share the mean of their positions."""
    order = sorted(range(len(values)), key=lambda i: values[i])
    ranks = [0.0] * len(values)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and values[order[j + 1]] == values[order[i]]:
            j += 1
        for k in range(i, j + 1):
            ranks[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return ranks


def spearman(x: list[float], y: list[float]) -> float | None:
    """Spearman rank correlation, None when undefined (fewer than 3 pairs or a constant series)."""
    if len(x) != len(y) or len(x) < 3:
        return None
    rx, ry = _ranks(x), _ranks(y)
    mx, my = sum(rx) / len(rx), sum(ry) / len(ry)
    cov = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    vx = sqrt(sum((a - mx) ** 2 for a in rx))
    vy = sqrt(sum((b - my) ** 2 for b in ry))
    return None if vx == 0 or vy == 0 else cov / (vx * vy)


def precision_at_k(rows: list[dict], k: int = 2, good: int = 4) -> float | None:
    """Per job: share of the k candidates ranked first by the model that the human scored >= `good`; averaged."""
    by_job: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_job[r["job_id"]].append(r)
    values = []
    for items in by_job.values():
        if len(items) < k:
            continue
        top = sorted(items, key=lambda r: (-r["model"], r["pair_id"]))[:k]
        values.append(sum(1 for r in top if r["human"] >= good) / k)
    return sum(values) / len(values) if values else None
