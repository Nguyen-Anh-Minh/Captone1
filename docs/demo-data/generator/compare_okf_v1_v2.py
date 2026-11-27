"""Compares okf-1.1 (backend/ai/okf/legacy_v1.py) and okf-2.0 (backend/ai/okf/engine.py) on the SAME inputs:
the 300-job demo dataset and the synthetic personas of eval300.py, whose relevant role families were chosen before
any run. Writes docs/demo-data/recruitment/okf-v1-v2-compare.json. Usage (repo root):
    python docs/demo-data/generator/compare_okf_v1_v2.py .

Honesty notes (copied into docs/evaluation/MATCHING_BENCHMARK.md):
- relevance = role family targeted by each persona, decided by the author, NOT judged by experts or HR;
- personas are synthetic and state no experience and no education beyond a field line;
- the numbers compare two rankings against the same self-made labels; they are not an accuracy claim.
"""
from __future__ import annotations

import json
import math
import os
import sys
import time

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
sys.path.insert(0, os.path.join(ROOT, 'backend/ai'))
from okf import engine as v2, legacy_v1 as v1  # noqa: E402

# Loads jobs, relations, dictionary, PERSONAS and RELEVANT exactly as eval300.py does. Only its declarations (the
# part before "# --- run") are executed, so its own report files are never rewritten.
_path = os.path.join(ROOT, 'docs/demo-data/generator/eval300.py')
_src = open(_path, encoding='utf-8').read()
_g: dict = {'__name__': 'eval300_loader'}
exec(compile(_src[:_src.index('# ---------------------------------------------------------------- run')], _path, 'exec'), _g)
jobs, rels, PERSONAS, RELEVANT, candidate, job_payload = (_g[k] for k in (
    'jobs', 'rels', 'PERSONAS', 'RELEVANT', 'candidate', 'job_payload'))


def ndcg(rel: list[bool], k: int = 10) -> float:
    dcg = sum(1 / math.log2(i + 2) for i, r in enumerate(rel[:k]) if r)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, sum(rel))))
    return dcg / ideal if ideal else 0.0


def mrr(rel: list[bool]) -> float:
    return next((1 / (i + 1) for i, r in enumerate(rel) if r), 0.0)


def v2_payload(cand: dict, job: dict) -> dict:
    """Same facts in the okf-2 contract: no experience information (UNKNOWN), the persona's field line as education."""
    c = {**cand, 'experience_state': 'UNKNOWN', 'experience_entries': [], 'education_text': cand['text'],
         'certification_text': '', 'cv_readable': True}
    return {'candidate': c, 'job': {**job_payload(job), 'title': job['title'], 'qualifications': []},
            'relations': rels}


def run(engine_name: str) -> dict:
    out, lat = {}, []
    for p in PERSONAS:
        cand, _, _ = candidate(p)
        rows = []
        for j in jobs:
            t0 = time.perf_counter()
            if engine_name == 'v1':
                r = v1.match({'candidate': cand, 'job': job_payload(j), 'relations': rels})
            else:
                r = v2.match(v2_payload(cand, j))
            lat.append(time.perf_counter() - t0)
            rows.append((r['score'], j, r))
        rows.sort(key=lambda x: (-x[0], x[1]['external_id']))
        rel = [j['role_family'] in RELEVANT[p] for _, j, _ in rows]
        req_gap = 0
        for _, j, r in rows[:5]:
            req = {s['skill'] for s in j['required_skills']}
            req_gap += any(m in req for m in r['missing_skills'])
        out[p] = {'p_at_5': sum(rel[:5]) / 5, 'ndcg_at_10': round(ndcg(rel), 3), 'mrr': round(mrr(rel), 3),
                  'top5_with_unevidenced_required_skill': req_gap,
                  'top5': [(j['external_id'], j['role_family'], round(s, 3)) for s, j, _ in rows[:5]]}
        if engine_name == 'v2':
            out[p]['eligibility_top10'] = [r['eligibility'] for _, _, r in rows[:10]]
    agg = {m: round(sum(v[m] for v in out.values()) / len(out), 3) for m in ('p_at_5', 'ndcg_at_10', 'mrr')}
    agg['top5_with_unevidenced_required_skill'] = sum(v['top5_with_unevidenced_required_skill'] for v in out.values())
    lat.sort()
    agg['latency_ms_p50'] = round(lat[len(lat) // 2] * 1000, 3)
    agg['latency_ms_p95'] = round(lat[int(len(lat) * 0.95)] * 1000, 3)
    return {'version': (v1 if engine_name == 'v1' else v2).VERSION, 'mean': agg, 'personas': out}


if __name__ == '__main__':
    report = {'dataset': {'jobs': len(jobs), 'personas': len(PERSONAS), 'relations': len(rels)},
              'labels': 'self-defined role families (eval300.py RELEVANT), not expert labels',
              'v1': run('v1'), 'v2': run('v2')}
    dest = os.path.join(ROOT, 'docs/demo-data/recruitment/okf-v1-v2-compare.json')
    with open(dest, 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: report[k]['mean'] for k in ('v1', 'v2')}, indent=1))
