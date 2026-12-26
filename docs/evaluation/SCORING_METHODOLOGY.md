# Scoring methodology — OKF okf-2.3.0

okf-2.3.0 (2026-12-20) = okf-2.2.0 + a criterion with no data in the CV (`nodata`) earns 0 in the fit score instead of 50% (its range stays [0, 1]; eligibility still reports it). Example: HR job needing 12 months + a college degree, CV whose experience dates and education cannot be read: 61% → about 37%. CVs with readable sections are unchanged.

okf-2.2.0 (2026-12-08) = okf-2.1.0 + a capped bonus (§3c). okf-2.1.0 (2026-12-06) = okf-2.0.0 + experience relevance
(§3a) + negated credentials ignored (§3b). The version is part of the match cache key, so results computed by an older
version are recomputed on the next request.

Source of truth: `backend/ai/okf/engine.py` (tests: `backend/ai/tests/test_okf_v2.py`, `test_okf.py`,
`test_match_features.py`, `test_okf_relevance.py`). okf-1.1.0 is kept unchanged in `backend/ai/okf/legacy_v1.py` for comparison only.
Student pages and HR ranking read the **same** `MatchingService` result (same cache key, same `match_results` row).

## 1. What is (and is not) scored

| Output | Meaning | Used for |
|---|---|---|
| `score` → `overallScore` | **Professional Fit Score**, provisional, 0–100 | ranking (student list, HR list) |
| `score_low`/`score_high` → `scoreRange` | range supported by the evidence | always shown with the score |
| `observed_score` → `observedScore` | same formula over criteria that have data only | information, **never** ranking |
| `evidence_coverage` | share of applicable weight backed by evaluable evidence | display, `data_sufficiency` |
| `data_sufficiency` | `SUFFICIENT` (≥ 0.6) · `LIMITED` (≥ 0.25) · `INSUFFICIENT` | UI says "chưa đủ dữ liệu", HR list shows apart, unranked |
| `eligibility` | `REQUIREMENTS_MET` · `VERIFICATION_REQUIRED` · `INSUFFICIENT_DATA` · `REQUIREMENTS_NOT_MET` | separate from the score; never subtracts points |

Candidate preferences (desired role/field) are **not** an input. The LLM never produces or edits a score.

## 2. Requirement statuses

`SATISFIED` (verified and met) · `VERIFICATION_REQUIRED` (stated, not verified) · `PARTIALLY_SATISFIED` (related or
transferable evidence, or a verified level below the minimum) · `UNKNOWN` (no evidence — **not** proof of absence) ·
`NOT_SATISFIED` (only from verified evidence: assessment level 0, degree below the minimum, known experience 0) ·
`NOT_APPLICABLE`.

Skill match types: `EXACT_MATCH`, `ALIAS_MATCH` (decided by the skill dictionary + `skill_aliases`),
`RELATED_SKILL` (ontology IMPLIES, ≤ 2 hops), `TRANSFERABLE_SKILL` (SIMILAR), `PREREQUISITE`, `NO_MATCH`.
Only curated `skill_relations` edges count; Kotlin→Swift and Android→iOS are SIMILAR 0.40: never equal, never
`SATISFIED`, and a REQUIRED Swift with only Kotlin gives `INSUFFICIENT_DATA` ("chỉ có Kotlin chuyển đổi được").

## 3. Criteria and baseline weights

Baseline weights for evaluation, **not an industry standard**: skills 0.40, experience 0.25, education 0.15,
certification 0.10, domain 0.10, assessment 0 (assessment verifies levels inside *skills*; adding it again would
count the same competence twice — its 10 % of the brief went to *domain*).
Weights are renormalised over **applicable** criteria only (`NOT_APPLICABLE` leaves the denominator). A criterion
that applies but has no data (`nodata`) stays in the denominator as `[0, 1]`.

| Criterion | Evidence | Value per requirement |
|---|---|---|
| Skills | job skills (REQUIRED w=1.0, PREFERRED w=0.4) | presence share 0.5 × relation strength **+** level share 0.5 × strength × `level_fit(level, need)`; level verified only by an assessment; CV presence or a self-declared level → level part is a range (declared level caps it) |
| Experience | dated periods of the CV experience section, each labelled DIRECT / PARTIAL / UNKNOWN / UNRELATED (§3a); each calendar month counted once, under its best label | low = direct/need, high = (direct + partial + unknown)/need (capped at 1); coverage = judged months / total. All dated work unrelated → `NOT_SATISFIED` (known, not missing). States: DATED, NONE_DECLARED (CV says so) → 0, UNDATED / UNKNOWN → no data |
| Education | job `DEGREE` (VOCATIONAL…DOCTORATE) / `MAJOR` (migration 0030) vs the masked education section | stated degree ≥ minimum → 1 (verification required); lower → 0 `NOT_SATISFIED`; still studying → [0,1]; not recognised → no data |
| Certification / licence | job `CERTIFICATION` / `LICENSE` (0030) vs masked certifications section + text, negated clauses removed first (§3b) | found → 1 (`CV_EXTRACTED`, verification required); not found → 0 `UNKNOWN`. Only mentioned in the job text → not scored, eligibility "cần xác minh", listed in `limitations` |
| Domain | mean of available signals: share of the candidate's sector skills in the job's sector (denominator ≥ 3, so one skill is never 100 %), education mentions the field/sector, relevant/total experience | coverage = signals/3 |

Per criterion: `provisional = low + 0.5 × (high − low)` (`UNVERIFIED_PRIOR`), `contribution = effectiveWeight ×
provisional`. Overall: `score = Σ contribution`, so `score_low ≤ score ≤ score_high` always holds (tested).

### 3a. Experience relevance (okf-2.1, `engine.relevance`, `RELEVANCE_RULES`)

Judged per work entry, from the entry's own words after negated clauses are removed (§3b); sector-neutral rules.
A job skill is SPECIALIST when its dictionary sector is the job's sector, CROSS_SECTOR otherwise (e.g. Teamwork);
with no sector data it is UNKNOWN_CLASSIFICATION and never promoted to specialist.

| Label | Rule |
|---|---|
| DIRECT_RELEVANCE | every distinctive word of the job title **and** a specialist skill named; or ≥ `specialist_share` (0.5) of the job's specialist REQUIRED skills, at least `min_specialist_named` (2) specialist skills, **and** a title word |
| PARTIAL_RELEVANCE | weaker evidence: a specialist skill named, ≥ 2 title words (or the whole title if shorter), or a candidate skill linked to a specialist job skill by IMPLIES ≥ `related_min_strength` (0.5) / SIMILAR ≥ `transferable_min_strength` (0.4). PREREQUISITE and 2-hop paths are not work evidence. Without sector data, named job skills count only here |
| UNRELATED | a real description (≥ `min_description_words` = 4 distinctive words) with none of the signals |
| UNKNOWN | too little description to judge |

These thresholds are **heuristics, not validated**: they are returned in `method.relevanceRules` (visible on
`/admin/ai-ops`), pinned by boundary tests (`tests/test_okf_relevance.py`: Android ≠ iOS, prerequisite ≠ work,
per-sector cases for IT, health, accounting, marketing, sales; overlapping months counted once) and must be
re-tuned on the `tune` split once independent labels exist (MATCHING_BENCHMARK.md §4).

### 3b. Negation

`_NEGATION_CUES` / `_CLAUSE_STOPS` are identical in `okf/engine.py` and `app/services/cv_parser.py` (asserted by
`test_parser_and_engine_share_one_negation_rule`). A negated clause starts at a cue ("chưa có", "chưa biết",
"chưa dùng", "không thành thạo", "no experience", "without"…) and ends at punctuation, a line break or a contrast
word ("nhưng", "tuy nhiên", "but"…). "không chỉ" / "not only" is emphasis, not negation. The parser does not
extract skills from negated clauses (PARSER_VERSION 4); OKF ignores them as experience and credential evidence.

### 3c. Bonus (okf-2.2, `engine._bonus`, `BONUS_POINTS`, `BONUS_CAP`)

Evidence a CV shows **beyond** the job's scored requirements adds points on top of the fit score, at most
`BONUS_CAP` = 10 points. A CV without it loses nothing (no penalty), and nothing a criterion already scores is added a
second time. Each item comes with its reason in `bonus.items` and in `factors` (type `bonus`); `base_score` is the
score before the bonus. Heuristic points, not validated weights:

| Evidence | Points | Counted only when |
|---|---|---|
| Work or internship experience directly relevant to the job (§3a) | +4 | the job does not require experience (otherwise the experience criterion already scores it) |
| ... partially relevant | +3 | same |
| ... any other dated work / internship | +1 | same |
| Projects section names 2+ of the job's skills / 1 skill | +3 / +2 | always (projects section only, negated clauses removed) |
| Recognised certificate (IELTS, TOEIC, TOEFL, JLPT, HSK, TOPIK, VSTEP, MOS, IC3, AWS Certified, CCNA, PMP, ACCA, CFA) the job text mentions | +3 each | the job did not declare it as a structured requirement (then the certification criterion scores it) |
| ... one the job does not mention | +1 each | same; certificates together at most +4 |

The certificate is "written in the CV", not verified with the issuer; the reason says so. Ranking uses the score with
the bonus; `scoreRange` is shifted by the same points (capped at 100).

## 4. The reported case: "Bác sĩ Lão khoa 48 %"

Stored row (`match_results`, okf-1.1.0, CV version 1ebe958b…): matched 5/6, missing "Khám chữa bệnh".
Job: REQUIRED Khám chữa bệnh (min 3), Lão khoa (3), Chăm sóc giảm nhẹ (2); PREFERRED Leadership, Cơ xương khớp,
Hồ sơ bệnh án điện tử (2). Weight total 3 × 1.0 + 3 × 0.4 = 4.2.

| okf-1.1 term | value | why |
|---|---|---|
| Leadership | 0.4 × 1.0 | CV-only skill **assumed level 2** = min 2 |
| Khám chữa bệnh | 1.0 × 0.16 | via IMPLIES 0.8 from Lão khoa, level 2−1 = 1, fit max(0.2,(1/3)^1.5) = 0.2 |
| Lão khoa | 1.0 × 0.5443 | assumed 2 vs min 3: (2/3)^1.5; ≥ 0.5 so shown as "Có" |
| Chăm sóc giảm nhẹ, Cơ xương khớp, Hồ sơ BA | 1.0 + 0.4 + 0.4 | assumed level 2 = min |
| skills | 2.9043 / 4.2 = 0.6915 | |
| total | 0.8 × 0.6915 + 0.1 × **0** (experience 0/12) + 0.1 × **0.5** (field) − **0.12** (penalty) = **0.4832 → 48 %** | |

The arithmetic was right; three inputs and two rules were wrong:
1. **Parser** — the CV is two columns; `pdfplumber.extract_text()` merged "KINH NGHIỆM LÀM VIỆC" and "KỸ NĂNG LIÊN QUAN"
   on one line, no heading matched, the whole CV became the private header: experience 0 months, no education.
   Re-reading the same file with the layout reader (`cv_parser.page_text`, PARSER_VERSION 2): experience,
   education and skills sections found, **41 months** of dated experience.
2. **Field** — "Y tế - Dược" was matched by words longer than 2 letters ("duoc") in the CV text → 0.5.
3. **Unknown level = 2** and "≥ 0.5 = Có": an unverified skill was shown green.
4. **Penalty** — "Khám chữa bệnh" received 0.16 credit *and* −0.12 as missing.

okf-2.0 on the same stored data (structure not read): experience is unknown `[0, 1]` (not 0), eligibility
`INSUFFICIENT_DATA`, every skill `VERIFICATION_REQUIRED` (no assumed level); range 39–97 %, coverage 31 %,
`data_sufficiency = INSUFFICIENT`, so the page says "Chưa đủ dữ liệu" instead of a percentage and HR lists the
candidate apart, unranked. After a re-upload read with columns
(reproduced in `test_v2_doctor_cv_read_with_columns_breakdown_is_reproducible`): skills [0.476, 0.952], experience
1.0 (41/12 relevant months), domain 1.0, education/certification not applicable (job has no structured
requirement; the job text mentions a licence → listed as limitation, eligibility `VERIFICATION_REQUIRED`).
Weights 0.40/0.25/0.10 → 0.533/0.333/0.133: range **72–97 %**, provisional **~85 %**, coverage 73 %. The number is
higher than 48 % because the CV now shows 41 months of relevant experience and the field, not because of any
adjustment; the range shows how much depends on unverified skill levels.

## 5. Known limitations

- Degree, major, certification and licence requirements exist as data only for jobs saved with them (0030);
  existing jobs have none → those criteria are `NOT_APPLICABLE`, text mentions are reported, never assumed met.
- Credential verification (`CREDENTIAL_VERIFIED`, `HUMAN_VERIFIED`) does not exist yet: stated credentials stay
  `VERIFICATION_REQUIRED`.
- Relevance of an experience entry is lexical (skill names, title words, curated relations), not semantic; its
  thresholds are heuristics (§3a).
- Negation is rule-based: a cue the list does not contain, or a negation spanning two sentences, is not detected.
- `UNVERIFIED_PRIOR`, `PRESENCE_SHARE`, `MIN_DOMAIN_SKILLS` and the weights are documented parameters, not
  calibrated: no independent labels exist yet (see MATCHING_BENCHMARK.md).
- CVs parsed before PARSER_VERSION 2 (columns) or 4 (negation list) keep their old sections until the student
  uploads again.
