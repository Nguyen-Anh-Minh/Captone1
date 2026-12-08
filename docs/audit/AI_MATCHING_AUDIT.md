# AI matching & CV parsing audit — 2026-11-27

Scope actually examined: CV text extraction and section split, matching input, OKF engine, cache key, job content
hash, Student/HR result source, explanation UI. Each finding was reproduced on code or data before it was fixed.
Status: FIXED = changed and tested on branch `feature/career-intelligence-platform`. AM-01…AM-10, AM-12, AM-17 are
deployed and checked on the running site (REAL_WEBSITE_VERIFICATION.md); AM-13…AM-16 (2026-12-06) wait for the next build.

| ID | Finding | Severity | Priority | Status |
|---|---|---|---|---|
| AM-01 | Multi-column PDF read across columns → no heading, whole CV = private header | Critical | P0 | FIXED |
| AM-02 | Missing experience read as 0 months | High | P0 | FIXED |
| AM-03 | CV skill without level assumed level 2 | High | P0 | FIXED |
| AM-04 | Partial credit ≥ 0.5 shown green "Có" | High | P0 | FIXED |
| AM-05 | Missing REQUIRED skill counted twice (credit + penalty) | Medium | P0 | FIXED |
| AM-06 | Field relevance by 3+ letter words of the field label | Medium | P0 | FIXED |
| AM-07 | Job `contentHash` ignores min level and field → stale cached score | High | P0 | FIXED |
| AM-08 | No structured degree / certification / licence requirements | High | P0 | FIXED (backend + HR wizard step 5) |
| AM-09 | Overall bar labelled "Kỹ năng"; donut/bar draw progress at 0 % | Low | P1 | FIXED |
| AM-10 | Recommendation list filled with jobs that do not fit | Medium | P1 | FIXED |
| AM-11 | No independent labels for matching or extraction | High | P2 | OPEN — tooling ready (`evaluation/M11_REAL_BENCHMARK_RUNBOOK.md`), labels missing |
| AM-12 | Any dated work counted as relevant experience if one word matched | High | P0 | FIXED (okf-2.1 relevance rules) |
| AM-13 | Rule change shipped without a version bump → stale cached scores | Medium | P0 | FIXED 2026-12-06 (okf-2.1.0) |
| AM-14 | "Chưa có chứng chỉ X" counted as certificate X | Medium | P0 | FIXED 2026-12-06 |
| AM-15 | Parser and OKF negation lists could drift; "chưa dùng X" not a cue | Low | P1 | FIXED 2026-12-06 (one list, asserted equal; PARSER_VERSION 4) |
| AM-16 | Recommendation card drew a provisional score bar when data is insufficient | Low | P1 | FIXED 2026-12-06 |
| AM-17 | HR compare table took criteria from the first candidate only | Low | P1 | FIXED (union of criteria) |

**AM-01** — *Cause*: `extract_text` joined `page.extract_text()` lines; two columns share a line
("KINH NGHIỆM LÀM VIỆC KỸ NĂNG LIÊN QUAN"). *Files*: `app/services/cv_parser.py`. *Fix*: word-coordinate reader,
split only when both sides have a heading; `PARSER_VERSION 2` forces re-parse of identical re-uploads.
*Acceptance*: real doctor CV → experience/education/skills sections, 41 months (CV_EXTRACTION_BENCHMARK.md);
`tests/test_cv_layout.py`.

**AM-02** — *Cause*: `experience_months` defaulted to 0 when no section was read. *Files*: `okf/engine.py`,
`app/services/match_features.py`. *Fix*: states DATED / NONE_DECLARED / UNDATED / UNKNOWN; only the CV's own words
make "no experience"; missing data is `[0, 1]`. *Acceptance*: `test_experience_states`,
`test_missing_experience_section_is_unknown_not_zero`.

**AM-03 / AM-04** — *Cause*: `CV_ONLY_LEVEL = 2`, `MATCHED_AT = 0.5`. *Fix*: presence and level are separate
evidence; only assessments verify a level; status chips by verified status, green only for SATISFIED.
*Acceptance*: `test_presence_is_not_a_verified_level`, UI `REQUIREMENT_STATUS`.

**AM-05** — *Fix*: penalty removed; hard requirements reported as `eligibility`. *Acceptance*:
`test_missing_required_skill_cannot_be_bought_back_with_extras` (eligibility + lower score).

**AM-06** — *Fix*: domain = sector share of skills (denominator ≥ 3), education phrase, relevant/total experience.
*Acceptance*: `test_one_skill_of_the_sector_is_not_full_domain`, `test_domain_mixes_…`.

**AM-07** — *Cause*: `contentHash` = title, description, requirements, experience, skill id + requirement only.
*Files*: `backend/core/src/modules/jobs/domain/job-rules.ts`. *Fix*: add min level, field, qualifications.
*Acceptance*: `job-rules.spec.ts` "contentHash changes with everything matching reads".

**AM-08** — *Fix*: migration 0030 `job_qualifications` (+ view), Core DTO/service, OKF education and certification
criteria; a licence only in the job text is never assumed met (eligibility + limitation). *Acceptance*:
`qualifications.spec.ts`, `jobs.service.spec.ts`, `test_education_*`, `test_certification_structured`,
migration up/revert/up on the throw-away MySQL.

**AM-10** — *Fix*: `/recommend` keeps REQUIREMENTS_NOT_MET and no-evidence jobs out of "Việc phù hợp" (still in
"cần học thêm"); HR insufficient-data candidates listed apart, unranked. *Acceptance*: `tests/test_ranking_routes.py`.

**Verified OK (no change needed)**: Student job list, job detail and HR ranking already used one
`MatchingService.get` result per (CV version, job, content hash, model key) — the same number on every page
(`test_student_and_hr_get_the_same_numbers`). OKF input already used the PII-masked copy.

**AM-12** — *Cause*: an entry was "relevant" when it mentioned any job skill or two title words, e.g. a sales entry
mentioning "Excel" would count fully for an accountant job that lists Excel. *Fix*: `engine.relevance` labels each entry DIRECT / PARTIAL /
UNKNOWN / UNRELATED from specialist skills (dictionary sector = job sector), title words and curated IMPLIES /
SIMILAR edges; months counted once under the best label; low = direct months, high = direct + partial + unknown.
Thresholds are heuristics returned in `method.relevanceRules`. *Acceptance*: `tests/test_okf_relevance.py`,
`test_relevant_experience_is_separate_from_total`, `test_okf_experience_runtime.py`. Doc: SCORING_METHODOLOGY §3a.

**AM-13** — *Cause*: `VERSION` stayed `okf-2.0.0` after AM-12; the version is part of the cache key
(`MatchingService._model_key` → `adapter.version`), so Redis could serve scores computed by the old rules.
*Fix*: `okf-2.1.0`. *Acceptance*: `test_version_is_2_1`; after deploy, HR analysis shows "okf-2.1.0".

**AM-14** — *Fix*: `_certification` removes negated clauses (`_affirmed`, line by line) before searching.
*Acceptance*: `test_negated_certificate_is_not_counted` (Vietnamese with/without diacritics, English, mixed lines,
contrast word).

**AM-15** — *Fix*: "chưa dùng" added to the shared cue list; `test_parser_and_engine_share_one_negation_rule`
reads both files and asserts the lists are identical; `tests/test_cv_negation.py` covers the parser side.
