# Implementation plan — Career Intelligence Platform

Branch `feature/career-intelligence-platform` (from `main` a4eeb52). Progress and checkpoints:
`docs/IMPLEMENTATION_PROGRESS.md`. Order follows MASTER PROMPT §54; each milestone is tested before the next.

| # | Milestone | Priority | Status |
|---|---|---|---|
| M1 | Universal CV parser: multi-column PDF layout, multi-sector headings, month-level experience periods, parser version for re-parse | P0 | DONE (tests + real-file probe) |
| M2 | 48 % investigation, OKF okf-2.0.0 (criteria, ranges, eligibility, coverage, no assumed levels, no penalty) | P0 | DONE (tests, benchmark vs okf-1.1) |
| M3 | Structured job qualifications (degree, major, certification, licence) — migration 0030, Core API | P0 | DONE backend; HR wizard step 5 DONE (2026-11-27) |
| M4 | Unified match explanation (Student = HR), explanation persisted in `match_results.explanation`, HR insufficient-data group | P0/P1 | DONE |
| M5 | Matching visualization (job detail, recommendations, HR ranking + comparison) | P1 | DONE (type-check + unit tests; browser check pending rebuild) |
| M6 | Audit documents (system, student, HR, admin, AI matching, database, security) | P0 | PARTIAL: AI matching done; others pending |
| M7 | HR: qualifications in job form, candidate detail analysis, ATS pipeline + notes + audit log, dashboard | P1/P2 | PARTIAL: dashboard, jobs table, 7-step wizard, ATS Kanban/table (note → status history), AI ranking + compare, interview list (2026-11-27). candidate-detail analysis panel + status history (2026-11-28). HR actions traced by `application_status_history` (who/when/note) and `cv_access_logs` (CV opened); no separate HR audit screen; interview week calendar with overlap warning; several HR accounts per company (0038) |
| M8 | Student: edit/confirm extracted facts (no overwrite on re-parse), skill-gap answers, preference fit separate | P1 | PARTIAL (2026-11-28): review/confirm education, experience, certifications (0035, `/student/profile/cv-review`); career map (DNA, mobility, radar, what-if). preference fit shown apart from the score; Skill Passport (expiry, shared sections, new link; 0036); skill-gap answers (0037, self-declared, never scored). DONE except real-system check |
| M9 | Admin Control Center: user management (lock/unlock, soft delete, sessions), taxonomy management, matching config versions, AI ops, audit | P1/P2 | PARTIAL (2026-11-28): layout, dashboard, user CRUD, audit log, session revocation, company suspend/request-info, all-jobs management, AI ops/monitoring (`/admin/ai-ops`). taxonomy management already in `/admin/knowledge`. matching config: read-only OKF configuration panel on `/admin/ai-ops` (version, weights, confidence, rules, ontology hash; changes = new OKF version, never runtime). DONE |
| M10 | Performance measurement (p50/p95 per stage) and optimisation | P3 | TODO |
| M11 | Real benchmark with independent labels | P2 | BLOCKED on labels (MATCHING_BENCHMARK.md §4) |

## Checkpoint 2 — 2026-11-27 (session stopped on request; nothing committed)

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
