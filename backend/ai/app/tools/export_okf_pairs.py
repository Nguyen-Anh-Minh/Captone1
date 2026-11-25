"""
Export the exact OKF inputs of labelled (CV version, job) pairs for `python -m okf.eval`.

Reads the labels CSV on stdin (columns pair_id, job_id, cv_id = CV version id, ...) and writes one JSON line per
pair on stdout: {"pair_id": ..., "input": <OKF input>}. Inputs are built by MatchingService.prepare, so evaluation
sees what production sends: masked CV text only, levels with their source, the current ontology.

PowerShell, from the repo root (the stack must be running):
  Get-Content backend/ai/okf/eval/labels.csv | docker compose exec -T ai python -m app.tools.export_okf_pairs `
    | Out-File -Encoding utf8 backend/ai/okf/eval/pairs.jsonl
"""
from __future__ import annotations

import asyncio
import csv
import json
import sys

from ..services.matching import MatchingService


async def export(lines: list[str]) -> int:
    service = MatchingService()
    written = 0
    for row in csv.DictReader(lines):
        prepared = await service.prepare(row["cv_id"], row["job_id"])
        if prepared["status"] != "READY":
            print(f"skip {row['pair_id']}: {prepared['status']}", file=sys.stderr)
            continue
        sys.stdout.write(json.dumps({"pair_id": row["pair_id"], "input": prepared["input"].model_dump(by_alias=True)},
                                    ensure_ascii=False) + "\n")
        written += 1
    return written


if __name__ == "__main__":
    n = asyncio.run(export(sys.stdin.read().lstrip("﻿").splitlines()))
    print(f"exported {n} pairs", file=sys.stderr)
