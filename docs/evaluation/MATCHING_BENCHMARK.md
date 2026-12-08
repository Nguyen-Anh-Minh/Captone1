# Matching benchmark — okf-1.1.0 vs okf-2.x

**Status: comparative, not an accuracy claim.** No independent reference labels (lecturer, industry expert or HR)
exist yet: `backend/ai/okf/eval/labels.csv` is empty and `okf/eval/sample/labels.csv` is marked "mẫu tự tạo để
kiểm thử script, không phải nhãn thật". The figures below compare two rankings against the same self-defined
labels; they must not be quoted as "OKF accuracy".

## 1. 300-job demo dataset, 12 synthetic personas (2026-11-27)

Script: `python docs/demo-data/generator/compare_okf_v1_v2.py .` → `docs/demo-data/recruitment/okf-v1-v2-compare.json`.
Inputs identical for both engines (jobs-all.json, ontology from migrations 0016/0023/0026, personas of
`eval300.py`). Relevance = role families each persona targets, chosen by the author **before** any run.
Personas state no experience: okf-1 reads that as 0 months, okf-2 as unknown.

| Mean over 12 personas | okf-1.1.0 | okf-2.0.0 |
|---|---|---|
| Precision@5 | 0.967 | 0.983 |
| NDCG@10 | 0.843 | 0.914 |
| MRR | 1.000 | 1.000 |
| top-5 jobs with a REQUIRED skill lacking evidence (60 slots) | 3 | 2 |
| engine latency p50 / p95 (ms, pure call, this PC) | 0.555 / 0.663 | 0.671 / 1.243 |

**Re-run 2026-12-06 with okf-2.1.0** (same script, same inputs; `okf-v1-v2-compare.json` regenerated): P@5 0.983,
NDCG@10 0.914, MRR 1.000, 2 top-5 slots with an unevidenced REQUIRED skill — identical to okf-2.0.0. Expected: the
personas state no experience and no certificates, so the two okf-2.1 changes (experience relevance, negated
credentials) have nothing to act on here. Engine latency p50/p95 on the cloud workspace: okf-1.1 0.519/0.569 ms,
okf-2.1 0.620/0.684 ms per call. This run therefore shows okf-2.1 did not regress the ranking; it says nothing about
whether the relevance rules are right (that needs §4).

## 2. Script sample (8 pairs, labels NOT real)

`python -m okf.eval okf/eval/sample/labels.csv okf/eval/sample/pairs.jsonl --split all`
(the tool now also reports `legacy_v1`):

| | okf-2.x (2.0.0 and 2.1.0 identical) | okf-1.1.0 | skill-overlap baseline |
|---|---|---|---|
| Spearman | 0.920 | 0.969 | 0.654 |
| precision@2 | 0.75 | 0.75 | 0.50 |

okf-2 is **lower** than okf-1 here. With 8 invented pairs this says nothing either way; it is reported because
the brief forbids hiding unfavourable results. CI keeps its gate (`--min-spearman 0.5`): 0.920 passes.

## 3. Behaviour checks (specification, not accuracy)

Unit/regression tests encode the required behaviour (all passing): presence ≠ verified level; not found =
UNKNOWN; only an assessment yields NOT_SATISFIED for a skill; Kotlin ≠ Swift, Android ≠ iOS (transferable,
capped by the relation weight); one sector skill ≠ 100 % domain; one criterion at 100 % with the rest missing
gives ~77 %, not 100 %; `score_low ≤ score ≤ score_high`; assessment adds no second score; missing data is
`[0, 1]`, not 0; HR lists insufficient-data candidates apart, unranked; Student and HR receive identical numbers.

## 4. What a real benchmark still needs (M11 — tooling ready, labels missing)

1. 60+ CV–job pairs across ≥ 6 sectors, CVs synthetic or consented and masked.
2. Two independent raters per pair (`okf/eval/HUONG_DAN_CHAM.md`, `label-tool.html`), agreement measured with
   `okf/eval/agreement.py` before use.
3. Then: Precision/Recall@K, NDCG@K, MRR per sector, tune/test split by job, both engines through `python -m okf.eval`.
4. Step-by-step runbook with one-click commands: `docs/evaluation/M11_REAL_BENCHMARK_RUNBOOK.md`.
