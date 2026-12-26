# Matching benchmark — OKF

**Status: comparative, not an accuracy claim.** No independent judgement of CV–job pairs (lecturer, industry expert or HR)
exists yet: `backend/ai/okf/eval/labels.csv` is empty.

## 1. Real postings (2026-12-26, okf-2.3.0)

`cd backend/ai && python -m okf.eval.real_benchmark` (seed 2026, repeatable; data: `backend/core/data/real-postings.json.gz`).

Question: if a candidate has exactly the skills a real posting asks for, does the scorer put postings of the same
occupation group first? 280 held-out VietJobs postings (20 per group) are the queries, 700 other real postings (50 per
group) are the pool. "Relevant" = same category in the dataset, a label that neither the team nor the engine gave. The
posting's sector is left out of the input, so the domain criterion cannot read the answer.

| Mean over 280 queries | P@5 | NDCG@10 | MRR |
|---|---|---|---|
| okf-2.3.0 | 0.196 | 0.194 | 0.368 |
| okf-1.1.0 | 0.186 | 0.178 | 0.371 |
| plain skill overlap (Jaccard) | **0.218** | **0.201** | **0.372** |
| random order | 0.071 | — | — |

Reading: OKF ranks related postings first about 2.8 times as often as chance, but on this task it is **not better than
plain skill overlap**. Its added value is what overlap cannot give (requirement by requirement reasons, a range, eligibility,
experience / education / certificates, partial credit for related skills), and none of that is measured here. Many real
postings list mostly soft skills (Communication, Teamwork), which say little about the occupation. In the product,
recommendations are first limited to the sectors of the CV.

The earlier figures (P@5 0.983, NDCG@10 0.914 on 300 postings × 12 personas, 2026-11-27 and 2026-12-06) used postings and
relevance labels written by the project. Those postings were removed on 2026-12-26, so the figures can no longer be
reproduced and are withdrawn.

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
