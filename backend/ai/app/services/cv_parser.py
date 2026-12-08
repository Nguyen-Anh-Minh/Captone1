"""CV parsing (Design §3.2): text extraction -> sections -> skills -> structured JSON."""
from __future__ import annotations

import io
import re
import unicodedata
from datetime import datetime, timezone
from typing import Any

from ..config import settings
from . import ocr
from .skill_normalizer import SkillDictionary, fold

# Headings in folded form (lower-case, no diacritics): "Kỹ năng" and "Kĩ năng" both become "ky nang"/"ki nang".
SECTION_HEADINGS = {
    "summary": ["summary", "objective", "career objective", "about me", "profile", "professional summary",
                "career summary", "muc tieu", "muc tieu nghe nghiep", "gioi thieu", "gioi thieu ban than", "tom tat"],
    "education": ["education", "hoc van", "trinh do hoc van", "qua trinh hoc tap", "qua trinh dao tao", "dao tao",
                  "bang cap", "trinh do chuyen mon", "education and training"],
    "experience": ["experience", "work experience", "employment", "kinh nghiem", "kinh nghiem lam viec",
                   "professional experience", "work history", "employment history", "clinical experience",
                   "qua trinh cong tac", "qua trinh lam viec", "kinh nghiem chuyen mon", "kinh nghiem lam sang"],
    "projects": ["projects", "project", "personal projects", "du an", "du an ca nhan", "du an da tham gia",
                 "du an thuc te", "du an tieu bieu"],
    "skills": ["skills", "skill", "technical skills", "skills and tools", "tech stack", "technologies",
               "ky nang", "ki nang", "ky nang chuyen mon", "ki nang chuyen mon", "ky nang mem", "ki nang mem",
               "cong nghe", "cong nghe su dung", "cong cu", "core competencies", "competencies", "chuyen mon",
               "nang luc", "nang luc chuyen mon"],
    "languages": ["languages", "language", "ngoai ngu", "ngon ngu"],
    "certifications": ["certifications", "certificates", "certification", "chung chi", "chung chi chuyen mon",
                       "licenses", "licenses and certifications", "giay phep", "giay phep hanh nghe",
                       "chung chi hanh nghe", "training", "courses", "khoa dao tao", "cac khoa hoc",
                       "khoa hoc da tham gia"],
    "research": ["research", "publications", "research and publications", "nghien cuu", "nghien cuu khoa hoc",
                 "cong trinh nghien cuu", "bai bao khoa hoc"],
    "volunteer": ["volunteer", "volunteering", "volunteer experience", "tinh nguyen", "hoat dong tinh nguyen",
                  "cong tac tinh nguyen"],
    "achievements": ["achievements", "awards", "honors", "honors and awards", "awards and achievements",
                     "thanh tich", "thanh tuu", "giai thuong", "thanh tich dat duoc", "thanh tich va giai thuong"],
    "activities": ["activities", "hoat dong", "hoat dong ngoai khoa"],
    # Never scanned for skills and never sent to an LLM (core/pii.PRIVATE_SECTIONS).
    "personal": ["personal information", "personal details", "personal info", "contact", "contact information",
                 "thong tin ca nhan", "thong tin lien he", "lien he"],
    "references": ["references", "reference", "referees", "nguoi tham chieu", "tham chieu", "nguoi gioi thieu",
                   "nguoi xac nhan"],
}
_HEADING_NOISE = re.compile(r"[^a-z0-9 ]")
_BULLET = re.compile(r"^\s*[-•*+▪●◦–]")
_MAX_HEADING_WORDS = 6
# Where skills are searched. The header (name, contact) is never scanned; very short dictionary keys
# ("js", "ts", "ml"...) only count inside the skills/languages sections, where a list of skills is expected.
_SKILL_LIST_SECTIONS = ("skills", "languages")
_SKILL_PROSE_SECTIONS = ("summary", "experience", "projects", "certifications", "achievements", "activities",
                         "research", "volunteer")
_MIN_PROSE_KEY_LEN = 3
_DATE_RANGE = re.compile(
    r"(?:(\d{1,2})\s*[/.-]\s*)?((?:19|20)\d{2})\s*(?:[-–—]|đến|to)\s*"
    r"(?:(?:(\d{1,2})\s*[/.-]\s*)?((?:19|20)\d{2})|(present|now|current|nay|hiện tại|hiện nay))", re.I)
# Bumped when parsing changes in a way that makes an older parse of the same file worth redoing.
PARSER_VERSION = "4"  # 2: multi-column PDF layout, month-level experience periods; 3: negated skills not extracted;
# 4: "chưa dùng" is a negation cue too (same list as okf/engine.py)


# Negation, on folded text (so "chưa có", "chua co" and English all match). A negated span starts at an explicit cue
# and ends at the end of its clause: punctuation, or a contrast word that starts a new, affirmative clause
# ("chưa có kinh nghiệm Java nhưng thành thạo Python" -> only Java is negated). "và"/"and" keep the negation going
# ("chưa biết Java và SQL"). Not cues: "không chỉ"/"not only" (emphasis), "đang học"/"learning" (partial knowledge,
# kept as presence; its level stays unknown anyway), "không ngừng" (continuously).
_NEGATION_CUES = (
    r"chua co|chua tung|chua biet|chua lam|chua su dung|chua dung|chua thanh thao|khong co|khong biet|khong su dung|"
    r"khong thanh thao|khong ranh|no experience|no knowledge|not familiar|never used|never worked|lack of|"
    r"do not know|don t know|without")
_CLAUSE_STOPS = r"nhung|tuy nhien|ma|song|con|but|however|yet|though|although|whereas|while"
NEGATED_CLAUSE = re.compile(
    rf"\b(?:{_NEGATION_CUES})\b(?!\s+(?:chi|only)\b)(?:(?!\b(?:{_CLAUSE_STOPS})\b)[^.,;:!?\n])*")


def without_negated(line: str) -> str:
    """Folded line with negated clauses removed, used before scanning for skills or credentials. The CV text itself
    is never changed: this only decides what counts as evidence."""
    return NEGATED_CLAUSE.sub(" ", fold(line).replace("'", " ").replace("’", " "))


class CvParseError(Exception):
    pass


IMAGE_MIME_TYPES = ("image/jpeg", "image/png")
MIN_TEXT_CHARS = 200


def docx_text(document: Any) -> str:
    """Text of a DOCX in reading order, tables included. Many Word CV templates put the contact block, skills or the
    whole layout in tables; reading `paragraphs` alone skipped them (found by the 1,000-CV test, 08/12/2026).
    A merged cell appears once per grid position in python-docx, so repeated cells of one row are kept once."""
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    def block(element: Any, parent: Any) -> list[str]:
        out: list[str] = []
        for child in element.iterchildren():
            tag = child.tag.rsplit("}", 1)[-1]
            if tag == "p":
                out.append(Paragraph(child, parent).text)
            elif tag == "tbl":
                for row in Table(child, parent).rows:
                    seen: set[int] = set()
                    for cell in row.cells:
                        if id(cell._tc) in seen:
                            continue
                        seen.add(id(cell._tc))
                        out.extend(block(cell._tc, cell))
        return out

    return "\n".join(block(document.element.body, document))


def extract_text(data: bytes, mime_type: str, max_pages: int | None = None) -> str:
    """Text of a PDF (first `max_pages` pages), a DOCX, or a JPG/PNG image (OCR, ADR-0007).
    A PDF without a text layer (scanned) falls back to OCR of its first pages.
    A locked, damaged or unreadable file is a CvParseError (no retry)."""
    max_pages = max_pages or settings.max_pdf_pages
    try:
        if mime_type in IMAGE_MIME_TYPES:
            text = ocr.image_bytes_to_text(data)
            return _enough(text, from_ocr=True)
        if mime_type == "application/pdf":
            import pdfplumber
            with pdfplumber.open(io.BytesIO(data)) as pdf:
                text = "\n".join(page_text(page) for page in pdf.pages[:max_pages])
                if len(text.strip()) < MIN_TEXT_CHARS:
                    return _enough(ocr.pdf_pages_to_text(pdf), from_ocr=True)
        else:
            import docx
            text = docx_text(docx.Document(io.BytesIO(data)))
    except ocr.OcrError as exc:
        raise CvParseError(str(exc)) from exc
    except CvParseError:
        raise
    except Exception as exc:  # pdfminer / python-docx raise many types for locked or broken files
        kind = "PDF" if mime_type == "application/pdf" else "DOCX"
        raise CvParseError(f"Tệp {kind} bị khoá mật khẩu hoặc bị hỏng, không đọc được nội dung "
                           f"({type(exc).__name__}).") from exc
    return _enough(text, from_ocr=False)


# ---------------------------------------------------------------- layout (multi-column PDFs)
# A two-column CV (sidebar, Canva templates...) read line by line mixes both columns: "KINH NGHIỆM LÀM VIỆC" and
# "KỸ NĂNG LIÊN QUAN" end up on one line, no heading is recognised and the whole CV becomes the private header.
# Words are therefore read with their coordinates and, when the page has a vertical gutter with a section heading on
# each side, each column is emitted on its own.

# Line marking the start of the next column: split_sections goes back to the private header bucket. A visible symbol,
# not "\f": str.splitlines() treats a form feed as a line break and the marker would vanish.
COLUMN_BREAK = "␞"
_LINE_TOLERANCE = 3.0       # points: words whose tops differ less are on the same line
_GUTTER_MIN_WIDTH = 8       # points of (almost) empty page between two columns
_GUTTER_ZONE = (0.2, 0.8)   # a gutter is searched in this share of the page width
_MIN_COLUMN_SHARE = 0.15    # each column holds at least this share of the words


def page_text(page: Any) -> str:
    """Text of one pdfplumber page in reading order (columns one after the other)."""
    words = page.extract_words(x_tolerance=2, y_tolerance=_LINE_TOLERANCE)
    if not words:
        return page.extract_text() or ""
    return "\n".join(layout_lines(words, float(page.width)))


def _group_lines(words: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    lines: list[list[dict[str, Any]]] = []
    for w in sorted(words, key=lambda w: (float(w["top"]), float(w["x0"]))):
        if lines and abs(float(w["top"]) - float(lines[-1][0]["top"])) <= _LINE_TOLERANCE:
            lines[-1].append(w)
        else:
            lines.append([w])
    return [sorted(line, key=lambda w: float(w["x0"])) for line in lines]


def _join(words: list[dict[str, Any]]) -> str:
    return " ".join(str(w["text"]) for w in words)


def gutter(words: list[dict[str, Any]], width: float) -> float | None:
    """x of the widest vertical band, inside the middle of the page, that (almost) no word covers."""
    if width <= 0 or len(words) < 10:
        return None
    lo, hi = int(width * _GUTTER_ZONE[0]), int(width * _GUTTER_ZONE[1])
    cover = [0] * (hi - lo + 1)
    for w in words:
        for x in range(max(lo, int(float(w["x0"]))), min(hi, int(float(w["x1"]))) + 1):
            cover[x - lo] += 1
    allowed = max(1, len(words) // 40)  # a full-width name or title line may cross the gutter
    best: tuple[int, int] | None = None
    start = None
    for i, c in enumerate(cover + [allowed + 1]):
        if c <= allowed and start is None:
            start = i
        elif c > allowed and start is not None:
            if i - start >= _GUTTER_MIN_WIDTH and (best is None or i - start > best[1] - best[0]):
                best = (start, i)
            start = None
    if best is None:
        return None
    x = lo + (best[0] + best[1]) / 2
    left = sum(1 for w in words if float(w["x1"]) <= x)
    right = sum(1 for w in words if float(w["x0"]) >= x)
    if min(left, right) < _MIN_COLUMN_SHARE * len(words):
        return None
    return x


def layout_lines(words: list[dict[str, Any]], width: float) -> list[str]:
    """Reading-order lines. Two columns only when each side has a section heading of its own: dates aligned on the
    right of a single-column CV ("2019 – 2023") have a gutter too, but no heading, and must stay on their row."""
    lines = _group_lines(words)
    x = gutter(words, width)
    if x is None:
        return [_join(line) for line in lines]
    crosses = [any(float(w["x0"]) < x < float(w["x1"]) for w in line) for line in lines]
    left = [[w for w in line if float(w["x1"]) <= x] for line in lines]
    right = [[w for w in line if float(w["x0"]) >= x] for line in lines]
    if not (any(heading_of(_join(p)) for p in left if p) and any(heading_of(_join(p)) for p in right if p)):
        return [_join(line) for line in lines]

    in_columns = [i for i, c in enumerate(crosses) if not c]
    first, last = in_columns[0], in_columns[-1]
    top = [_join(line) for line in lines[:first]]        # full-width name / title above the columns
    bottom = [_join(line) for line in lines[last + 1:]]  # full-width footer below them
    col_left: list[str] = []
    col_right: list[str] = []
    for line, crossing, lpart, rpart in zip(lines[first:last + 1], crosses[first:last + 1],
                                            left[first:last + 1], right[first:last + 1]):
        if crossing:  # a long line inside the columns belongs to the column it starts in
            (col_left if float(line[0]["x0"]) < x else col_right).append(_join(line))
            continue
        if lpart:
            col_left.append(_join(lpart))
        if rpart:
            col_right.append(_join(rpart))
    return top + col_left + [COLUMN_BREAK] + col_right + [COLUMN_BREAK] + bottom


def _enough(text: str, from_ocr: bool) -> str:
    if len(text.strip()) >= MIN_TEXT_CHARS:
        return text
    if from_ocr:
        raise CvParseError("Không đọc được đủ chữ từ ảnh CV. Hãy chụp thẳng, đủ sáng, chữ rõ nét, "
                           "hoặc tải CV dạng PDF/DOCX.")
    raise CvParseError("The file has too little text (scanned or empty CV?)")


def heading_of(line: str) -> str | None:
    """Section name if the line is a heading: "KĨ NĂNG", "Kỹ năng chuyên môn:", "1. SKILLS & TOOLS"..."""
    if _BULLET.match(line) or re.search(r":\s*\S", line):
        return None  # a list item or "Công cụ: Git, Figma" is content, not a heading
    key = " ".join(_HEADING_NOISE.sub(" ", fold(line)).split())
    key = re.sub(r"^\d+ ", "", key)  # numbered headings "1. Học vấn"
    if not key or len(key.split()) > _MAX_HEADING_WORDS:
        return None
    for name, heads in SECTION_HEADINGS.items():
        if key in heads:
            return name
    # "Kỹ năng chuyên môn & công cụ" -> skills: a known heading followed by at most 3 words, on a short line.
    for name, heads in SECTION_HEADINGS.items():
        if any(key.startswith(h + " ") and len(key.split()) - len(h.split()) <= 3 for h in heads if len(h) > 4):
            return name
    return None


def split_sections(text: str) -> dict[str, str]:
    sections: dict[str, list[str]] = {"header": []}
    current = "header"
    for line in unicodedata.normalize("NFC", text).splitlines():
        if line.strip() == COLUMN_BREAK:
            # Text at the top of a column before its first heading (photo caption, contact block of a sidebar) is
            # not attached to the previous column's last section: it goes to the private header, never scanned.
            current = "header"
            continue
        hit = heading_of(line)
        if hit:
            current = hit
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(line)
    return {k: "\n".join(v).strip() for k, v in sections.items()}


def _month_index(month: str | None, year: str) -> int:
    """Months since year 0; a bare year is its January, so "2019 - 2023" stays 48 months (no inflated guess)."""
    m = int(month) if month and 1 <= int(month) <= 12 else 1
    return int(year) * 12 + m - 1


def experience_periods(experience_text: str, now: datetime | None = None) -> list[tuple[int, int]]:
    """Half-open [start, stop) month periods written in the experience section: "2019 - 2023", "06/2020 – nay",
    "03.2021 - 08/2022". Duration = stop - start."""
    now = now or datetime.now(timezone.utc)
    periods = []
    for m1, y1, m2, y2, open_end in _DATE_RANGE.findall(experience_text):
        start = _month_index(m1, y1)
        stop = now.year * 12 + now.month - 1 if open_end else _month_index(m2, y2)
        if stop > start:
            periods.append((start, stop))
    return periods


def experience_entries(experience_text: str, now: datetime | None = None) -> list[dict[str, Any]]:
    """One entry per dated period of the experience section: {start, stop, text}. Each undated line goes to the
    nearest dated line (ties to the one above), so "Bác sĩ điều trị / Bệnh viện X / 06/2021 - nay / - Khám..." is one
    entry whichever side of the dates the role is written on. Used to tell relevant from total experience."""
    lines = [line for line in (experience_text or "").splitlines() if line.strip()]
    dated: list[tuple[int, tuple[int, int]]] = []
    for i, line in enumerate(lines):
        periods = experience_periods(line, now)
        if periods:
            dated.append((i, periods[0]))
    if not dated:
        return []
    texts: list[list[str]] = [[] for _ in dated]
    for i, line in enumerate(lines):
        nearest = min(range(len(dated)), key=lambda k: (abs(dated[k][0] - i), dated[k][0] > i))
        texts[nearest].append(line.strip())
    return [{"start": p[0], "stop": p[1], "text": "\n".join(t)} for (_, p), t in zip(dated, texts)]


def merged_months(periods: list[tuple[int, int]]) -> int:
    """Months covered by half-open [start, stop) periods, overlaps counted once."""
    total, reach = 0, None
    for start, stop in sorted(periods):
        if reach is not None and stop <= reach:
            continue
        total += stop - (start if reach is None else max(start, reach))
        reach = stop
    return total


def estimate_experience_months(experience_text: str, now: datetime | None = None) -> int:
    """Total months covered by the periods; overlapping periods (two jobs at the same time) are counted once."""
    return merged_months(experience_periods(experience_text, now))


def ats_score(sections: dict[str, str], text: str) -> int:
    """Simple CV quality score 0-100: section completeness, quantified results, length."""
    score = sum(15 for s in ("education", "experience", "skills", "projects") if sections.get(s))
    if re.search(r"\d+\s*%|\d+\+?\s*(users|customers|người dùng)", text, re.I):
        score += 20
    words = len(text.split())
    score += 20 if 250 <= words <= 900 else 10
    return min(score, 100)


def parse_cv(text: str, skills: SkillDictionary) -> tuple[dict[str, Any], dict[int, str]]:
    """Rule-based parse. The LLM (if enabled) can enrich parsed_data; skills always go through the dictionary."""
    sections = split_sections(text)
    found: dict[int, str] = {}

    def scan(part: str | None, min_key_len: int) -> None:
        for line in (part or "").splitlines():
            # "chưa có kinh nghiệm Java" names Java but is evidence of NOT having it: negated spans are not scanned.
            for skill_id in skills.find_in_text(without_negated(line), min_key_len):
                found.setdefault(skill_id, line.strip()[:300])

    if len(sections) == 1:
        # No heading recognised: the whole CV is one block, scan it but ignore the ambiguous short keys.
        scan(sections.get("header"), _MIN_PROSE_KEY_LEN)
    else:
        for name in _SKILL_LIST_SECTIONS:
            scan(sections.get(name), 1)
        for name in _SKILL_PROSE_SECTIONS:
            scan(sections.get(name), _MIN_PROSE_KEY_LEN)
    parsed = {
        # Preserve the text under detected headings verbatim. Core displays these
        # extracted facts to the CV owner; it does not infer profile preferences.
        "sections": {k: v[:4000] for k, v in sections.items() if v.strip()},
        "experience_months": estimate_experience_months(sections.get("experience", "")),
        # Lets matching tell "the CV states no experience" (structure read, no experience section, or a section
        # without dates -> 0 / unknown) from "the CV could not be read into sections" (unknown, never 0).
        "structure": {
            "sections_found": sorted(k for k, v in sections.items() if k != "header" and v.strip()),
            "experience_dated": bool(experience_periods(sections.get("experience", ""))),
        },
        "parser": PARSER_VERSION,
        "raw_text": text[:20000],
        "skills": [skills.names[sid] for sid in found],
        "dictionary": skills.fingerprint,
    }
    return parsed, found


_ITEM_SPLIT = re.compile(r"[\n,;|•●▪◦]+|\s[-–]\s")
_MAX_OTHER_SKILLS = 20


def other_skills(skills_section: str | None, skills: SkillDictionary) -> list[str]:
    """Items of the CV's skills section that the dictionary does not know, kept as the CV wrote them.

    Shown to the CV owner next to the recognised skills, so a CV of any sector shows everything it lists; they are
    not used for matching (OKF only uses dictionary skills). A line that contains a known skill is left out: it is
    already shown as that skill.
    """
    seen: set[str] = set()
    out: list[str] = []
    for raw in _ITEM_SPLIT.split(skills_section or ""):
        item = _BULLET.sub("", raw).strip(" .:-–\t")
        if not (2 <= len(item) <= 60) or len(item.split()) > 8 or heading_of(item):
            continue
        if skills.find_in_text(item):
            continue
        key = fold(item)
        if key in seen:
            continue
        seen.add(key)
        out.append(item)
        if len(out) >= _MAX_OTHER_SKILLS:
            break
    return out
