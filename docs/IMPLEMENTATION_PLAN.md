# Implementation plan — Career Intelligence Platform

Branch `feature/career-intelligence-platform` (from `main` a4eeb52). Progress and checkpoints:
`docs/IMPLEMENTATION_PROGRESS.md`. Order follows MASTER PROMPT §54; each milestone is tested before the next.

| # | Milestone | Priority | Status (2026-12-06) |
|---|---|---|---|
| M1 | Universal CV parser: multi-column PDF layout, multi-sector headings, month-level experience periods, negated skills, parser version for re-parse | P0 | DONE — PARSER_VERSION 4 (2026-12-06: "chưa dùng" cue). Open, moved to Parser V5: scanned and multi-page two-column CVs |
| M2 | 48 % investigation, OKF okf-2 (criteria, ranges, eligibility, coverage, no assumed levels, no penalty, experience relevance, negated credentials) | P0 | DONE — okf-2.1.0 (2026-12-06), SCORING_METHODOLOGY §3a/§3b, `test_okf_relevance.py`; benchmark re-run, no regression |
| M3 | Structured job qualifications (degree, major, certification, licence) — migration 0030, Core API, HR wizard step 5 | P0 | DONE |
| M4 | Unified match explanation (Student = HR), persisted in `match_results.explanation`, HR insufficient-data group | P0/P1 | DONE |
| M5 | Matching visualization (job detail, recommendations, HR ranking + comparison) | P1 | DONE — union of criteria in compare; no provisional bar when data is insufficient (2026-12-06) |
| M6 | Audit documents | P0 | DONE — `docs/audit/`: SYSTEM, STUDENT_PORTAL, HR_PORTAL, ADMIN_PORTAL, AI_MATCHING, DATABASE, SECURITY, REAL_WEBSITE_VERIFICATION |
| M7 | HR portal: dashboard, 7-step wizard, ATS (Kanban/table, status history), AI ranking + compare, candidate analysis, interview week calendar, several HR per company (0038) | P1/P2 | DONE — open outside scope: server-side job drafts (TC-JB-17) |
| M8 | Student: confirm extracted facts (0035), career map, Skill Passport (0036), skill-gap answers (0037), preference fit apart | P1 | DONE — checked on the browser (test case run 12/03) |
| M9 | Admin Control Center: users, companies, jobs, moderation, knowledge, AI ops, read-only OKF config, audit log | P1/P2 | DONE — OKF config now also shows `relevanceRules` |
| M10 | Performance measurement (p50/p95) and optimisation | P3 | DONE — `docs/evaluation/PERFORMANCE_REPORT.md` (3 optimisations measured before/after; API table 2026-12-06 and 11-28, CV-pipeline stages, p50/p95 per AI stage from `ai_activity_logs`). Open: PF-02 connection drops right after deploy (re-measure) |
| M11 | Real benchmark with independent labels | P2 | READY, waiting for labels (rater: Tô Chính Nguyên, team member → report as "nhãn do nhóm tự chấm theo quy trình chấm mù") — tooling + one-click commands in `docs/evaluation/M11_REAL_BENCHMARK_RUNBOOK.md`; no accuracy figure may be quoted before it runs |

## Checkpoint 2 — 2026-11-27 (session stopped on request; nothing committed)

> Historical record. Every "IN PROGRESS / NOT TESTED" item and open issue 1–3, 7 below was finished by 2026-12-06
> (see the table above); issues 4–6 are tracked in `docs/audit/` (SP-12, DB-13).

### Done and verified
| Item | Evidence |
|---|---|
| Dev DB backup | `E:\Capstone1\_backups\sscip\sscip-dev-20261127-034352.sql` (3.2 MB, mysqldump exit 0, sha256 file), restored into a new isolated `mysql:8.4` container (removed after): 51 tables + 8 views, identical row counts and schema (636 lines). Folder outside the repository; contains personal data. Scripts + counts saved next to it. |
| Deploy | `docker compose up -d --build --no-deps core ai web`; core/ai healthy, web up; Core `/health` ok; `/`, `/jobs`, `/login` 200; from AI container: MySQL, Redis, RabbitMQ, Ollama 0.40.18 reachable; no errors in core/ai logs. |
| Migration 0030 | applied on dev; row-count diff before/after = only `job_qualifications` (0 rows), `migrations` 30→31, views 8→9. |
| Perf bug found by E2E | first `/match/recommended` > Core 30 s timeout. Cause: `match_features.alias_used` scanned the whole dictionary per skill per job. Fix: `SkillDictionary.keys_of` (reverse index). prepare() for 30 jobs 8.68 s → 0.18 s. AI rebuilt alone with this fix. |
| Real-system E2E | `node scripts/e2e/career-intelligence-smoke.mjs` → 33/33 PASS (CV parsing of 8 synthetic CVs incl. two-column doctor CV, okf-2 explanation, Android≠iOS, recommendations, no-experience CV, unreadable CV, application, HR ranking, Student = HR numbers, insufficient-data group, identity reveal, cross-company 403, admin + RBAC 403/401, no CV header PII in match/recommend/talent responses). Creates test accounts `e2e.<stamp>.{a,b,c}@sscip.local` (two runs → 6 accounts, still in the DB). |
| Pre-deploy checks | AI 284 pass / 19 skip (14 = live Ollama opt-in, 5 = need DATABASE_URL; both groups then run: Ollama live 14/14, MySQL integration 5/5), Python 3.11 in the AI image, Core lint/build/204 tests, web lint/build/9 tests, migration up/revert 8/up + e2e 5/5 on throw-away MySQL :3307. |
| Browser UI | NOT TESTED: no browser tool in this session. Manual steps: log in as an `e2e…a` account (password in the script), open `/jobs/3b4bd2fd-6fb6-4884-9504-73084d6f8d5a` → panel shows "~xx %", range, coverage, eligibility, chips per status, "Cách tính điểm"; log in `hr.thegioididong@sscip.local` → Tìm ứng viên for "iOS Developer (Swift)" → ranked list + "Chưa đủ dữ liệu để xếp hạng" group, compare 2 candidates. |

### IN PROGRESS / NOT TESTED (working tree differs from the running containers)
- `backend/ai/app/services/cv_parser.py`: `NEGATED_CLAUSE` + `without_negated()` (lines ~64–79) used in `parse_cv.scan` (line ~334); `PARSER_VERSION = "3"` (line 60). NOT TESTED.
- `backend/ai/app/services/match_features.py`: `_NO_EXPERIENCE` (line 20) now requires the statement to end ("chưa có kinh nghiệm Java" ≠ no experience). NOT TESTED.
- `backend/ai/app/repositories/job_repository.py` `skills()`: adds skill `sector` (LEFT JOIN v_ai_skills); `adapters/okf/adapter.py` passes it; contract comment updated. NOT TESTED (integration test expectation will need the new key).
- `backend/ai/okf/engine.py` — **currently broken, do not deploy**:
  - added (lines ~73–91) `NEGATED_CLAUSE`, `_affirmed()` (copy of the parser rule; a test must assert both regexes are identical);
  - added (lines ~283–364) `skill_class()` SPECIALIST / CROSS_SECTOR / UNKNOWN_CLASSIFICATION, `RELEVANCE_RULES` (heuristic thresholds), `relevance()` DIRECT / PARTIAL / UNRELATED / UNKNOWN, `months_by_relevance()` (each month once, best label);
  - `_experience(cand, job, onto)` (line 366) rewritten: months split direct/partial/unknown/unrelated, low = direct, high = direct+partial+unknown, coverage = judged months / total;
  - **remaining edits**: delete line 615 (`sector_skills = …`), line 618 → `experience = _experience(cand, job, onto)`, line 33 `VERSION = "okf-2.1.0"`; certification check (`_certification`, `text = _key(...)`) → wrap with `_affirmed(...)` so "chưa có chứng chỉ X" is not evidence; add `RELEVANCE_RULES` to `method` output; `_domain` should use direct months (`experience["relevant"]`, unchanged key) — re-check.

### Open issues (not fixed)
1. Negation: parser/OKF changes above unfinished and untested.
2. HR comparison table takes the criteria list from the first candidate (`talent-search.tsx` `CriteriaCompare`) — use the union.
3. Recommendation card bar width uses the provisional score even when `dataSufficiency = INSUFFICIENT` — hide the bar then.
4. Multi-page two-column CVs and scanned multi-column CVs (OCR = one block) not handled.
5. CVs parsed before PARSER_VERSION 2/3 keep old sections until re-uploaded (re-analysis without upload = M8).
6. 6 e2e test accounts left in the dev DB (decide: keep or soft-delete via admin).
7. Docs to update after the engine is finished: SCORING_METHODOLOGY (§3a relevance rules), MATCHING_BENCHMARK (re-run compare script), IMPLEMENTATION_PROGRESS, new `docs/audit/REAL_WEBSITE_VERIFICATION.md` (results above).

### Next session, in order
1. Finish the 3 engine edits + certification negation; bump `okf-2.1.0` (changes the match cache key through the adapter version).
2. Tests: negation (mixed affirmative/negative sentences, "không chỉ"/"not only", có dấu/không dấu/English, contrast words), relevance per sector (Android, iOS, Backend, Y tế, Kế toán, Marketing, Bán hàng), month overlap, parser↔engine regex equality, PARSER_VERSION re-parse; update integration test for `skills().sector`.
3. Full AI suite in the AI image, Python 3.11 compile, benchmark compare, then rebuild AI only and re-run the E2E script.
4. FE fixes (issues 2–3), REAL_WEBSITE_VERIFICATION.md, then M6 audits → M8 → M7 → M9 → M10 → M11.

Data-safety rules for every milestone: migrations tested on the throw-away MySQL (127.0.0.1:3307) first; dev DB
backed up and the backup verified before a schema change is applied; no `down -v`, no volume prune, no reset.
