"""Ranking benchmark on the REAL postings of the job board (backend/core/data/real-postings.json.gz, VietJobs 2025, MIT).

    cd backend/ai && python -m okf.eval.real_benchmark            # prints the report, writes nothing

Question: if a candidate has exactly the skills a real posting asks for, does OKF put postings of the same occupation
group first among the other real postings?
  * query     = a held-out posting; its skill list becomes the candidate's skills (presence only, no level, no CV text);
  * pool      = `--pool` other real postings drawn with a fixed seed, the same number from each group;
  * relevant  = the pool posting has the same group as the query. The group is the dataset's own category (mapped to
                SCIP's fields when it was imported), NOT a label given by this team or by the engine;
  * baselines = random order (share of relevant postings) and plain skill overlap (Jaccard).
Limits: the group is coarse (15 groups) and the candidate is not a real CV. The figures say whether related postings are
ranked first; they are not the accuracy of a hiring decision, and no recruiter has judged them.
The posting's sector is left out of the engine input, so the domain criterion cannot read the answer.
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
import random
import time
from collections import defaultdict
from pathlib import Path

from okf import engine, legacy_v1

DATA = Path(__file__).resolve().parents[3] / 'core' / 'data' / 'real-postings.json.gz'
OTHER = 'Khác'  # "other": not an occupation group


def load() -> list[dict]:
    raw = json.loads(gzip.decompress(DATA.read_bytes()))
    at = {c: i for i, c in enumerate(raw['columns'])}
    return [{'id': r[at['id']], 'title': r[at['title']], 'field': r[at['field']], 'skills': r[at['skills']]}
            for r in raw['jobs'] if r[at['field']] != OTHER and len(r[at['skills']]) >= 3]


def score(module, names: list[str], job: dict) -> float:
    cand = {'skills': [{'name': n} for n in names], 'experience_months': 0, 'text': '', 'education': []}
    if module is engine:
        cand |= {'experience_state': 'UNKNOWN', 'experience_entries': [], 'education_text': '', 'certification_text': '',
                 'cv_readable': True}
    return module.match({'candidate': cand, 'relations': [], 'job': {
        'title': job['title'], 'experience_months': 0, 'qualifications': [],
        'skills': [{'name': n, 'requirement': r} for n, r in job['skills']]}})['score']


def jaccard(names: list[str], job: dict) -> float:
    a, b = set(names), {n for n, _ in job['skills']}
    return len(a & b) / len(a | b)


def metrics(rel: list[bool]) -> dict[str, float]:
    dcg = sum(1 / math.log2(i + 2) for i, r in enumerate(rel[:10]) if r)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(10, sum(rel))))
    return {'P@5': sum(rel[:5]) / 5, 'NDCG@10': dcg / ideal if ideal else 0.0,
            'MRR': next((1 / (i + 1) for i, r in enumerate(rel) if r), 0.0)}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--queries', type=int, default=20, help='queries per group')
    ap.add_argument('--pool', type=int, default=50, help='pool postings per group')
    ap.add_argument('--seed', type=int, default=2026)
    a = ap.parse_args()
    rng = random.Random(a.seed)
    groups: dict[str, list[dict]] = defaultdict(list)
    for j in load():
        groups[j['field']].append(j)
    pool, queries = [], []
    for field in sorted(groups):
        rows = sorted(groups[field], key=lambda j: j['id'])
        rng.shuffle(rows)
        queries += rows[:a.queries]
        pool += rows[a.queries:a.queries + a.pool]
    systems = {engine.VERSION: lambda n, j: score(engine, n, j), legacy_v1.VERSION: lambda n, j: score(legacy_v1, n, j),
               'skill overlap (Jaccard)': jaccard}
    print(f'{len(queries)} queries x {len(pool)} real postings, {len(groups)} groups, seed {a.seed}; '
          f'random P@5 = {a.pool / len(pool):.3f}')
    for name, fn in systems.items():
        got, t0 = [], time.perf_counter()
        for q in queries:
            names = [n for n, _ in q['skills']]
            ranked = sorted(pool, key=lambda j: (-fn(names, j), j['id']))
            got.append(metrics([j['field'] == q['field'] for j in ranked]))
        ms = (time.perf_counter() - t0) * 1000 / (len(queries) * len(pool))
        print(f'{name:26s}' + '  '.join(f'{k} {sum(g[k] for g in got) / len(got):.3f}' for k in ('P@5', 'NDCG@10', 'MRR'))
              + f'  {ms:.3f} ms/pair')


if __name__ == '__main__':
    main()
