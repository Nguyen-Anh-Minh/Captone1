# CV extraction benchmark

**Status: no labelled extraction dataset exists, so precision/recall/F1 of extraction are NOT measured.**
What has been measured is listed below with its method; nothing here is an estimate.

## 1. Real file, before/after the layout reader (2026-11-27)

One real two-column doctor CV already in the dev database (CV version 1ebe958b…), re-read with the working-tree
parser in a throw-away container (`docker run --rm`, code mounted read-only). Only section names, sizes and counts
were printed; no CV content left the container.

| | PARSER_VERSION 1 (stored) | PARSER_VERSION 2 |
|---|---|---|
| sections recognised | `header` only (34 lines) | `experience`, `education`, `skills` (+ header) |
| experience months | 0 | 41 |
| dictionary skills found | 6 | 6 |

Root cause: `pdfplumber.extract_text()` reads across both columns, so headings of the two columns share a line
("KINH NGHIỆM LÀM VIỆC KỸ NĂNG LIÊN QUAN") and none is recognised.

## 2. Synthetic regression set (all passing)

`tests/test_cv_layout.py`, `tests/test_match_features.py`, `tests/test_sectors.py`, `tests/test_ocr.py`:
two-column word layout and a real generated two-column PDF (column order, sections), right-aligned dates kept on
their row (no false column split), single-column text has no gutter, text above a column's first heading goes to
the private header, multi-sector headings (medical, licences, research, volunteer, training), month/year periods
with overlaps counted once, the four experience states, unrecognised headings → "unreadable", not "no
competence", alias decided by the dictionary, no raw PII in matching features.

## 3. Not covered yet

Scanned multi-column PDFs (OCR returns one text block), tables, CVs whose columns continue across pages,
English/Vietnamese mixed headings outside the list, structured extraction of each job/education entry
(only section text + dated periods today). A labelled set (≥ 30 CVs, ≥ 6 sectors, fields annotated by two
people) is needed before any precision/recall figure is published.
