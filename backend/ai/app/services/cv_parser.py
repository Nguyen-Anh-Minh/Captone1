"""CV parsing (Design §3.2): text extraction -> sections -> skills -> structured JSON."""
from __future__ import annotations

import io
import re
import unicodedata
from typing import Any

from ..config import settings
from . import ocr
from .skill_normalizer import SkillDictionary, fold

# Headings in folded form (lower-case, no diacritics): "Kỹ năng" and "Kĩ năng" both become "ky nang"/"ki nang".
SECTION_HEADINGS = {
    "summary": ["summary", "objective", "career objective", "about me", "profile",
                "muc tieu", "muc tieu nghe nghiep", "gioi thieu", "gioi thieu ban than", "tom tat"],
    "education": ["education", "hoc van", "trinh do hoc van", "qua trinh hoc tap"],
    "experience": ["experience", "work experience", "employment", "kinh nghiem", "kinh nghiem lam viec"],
    "projects": ["projects", "project", "personal projects", "du an", "du an ca nhan", "du an da tham gia",
                 "du an thuc te", "du an tieu bieu"],
    "skills": ["skills", "skill", "technical skills", "skills and tools", "tech stack", "technologies",
               "ky nang", "ki nang", "ky nang chuyen mon", "ki nang chuyen mon", "ky nang mem", "ki nang mem",
               "cong nghe", "cong nghe su dung", "cong cu"],
    "languages": ["languages", "language", "ngoai ngu", "ngon ngu"],
    "certifications": ["certifications", "certificates", "certification", "chung chi", "chung chi chuyen mon"],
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
_SKILL_PROSE_SECTIONS = ("summary", "experience", "projects", "certifications", "achievements", "activities")
_MIN_PROSE_KEY_LEN = 3
_YEAR_RANGE = re.compile(r"(20\d{2}|19\d{2})\s*[-–]\s*(20\d{2}|19\d{2}|present|nay|hiện tại)", re.I)


class CvParseError(Exception):
    pass


IMAGE_MIME_TYPES = ("image/jpeg", "image/png")
MIN_TEXT_CHARS = 200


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
                text = "\n".join(page.extract_text() or "" for page in pdf.pages[:max_pages])
                if len(text.strip()) < MIN_TEXT_CHARS:
                    return _enough(ocr.pdf_pages_to_text(pdf), from_ocr=True)
        else:
            import docx
            text = "\n".join(p.text for p in docx.Document(io.BytesIO(data)).paragraphs)
    except ocr.OcrError as exc:
        raise CvParseError(str(exc)) from exc
    except CvParseError:
        raise
    except Exception as exc:  # pdfminer / python-docx raise many types for locked or broken files
        kind = "PDF" if mime_type == "application/pdf" else "DOCX"
        raise CvParseError(f"Tệp {kind} bị khoá mật khẩu hoặc bị hỏng, không đọc được nội dung "
                           f"({type(exc).__name__}).") from exc
    return _enough(text, from_ocr=False)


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
        hit = heading_of(line)
        if hit:
            current = hit
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(line)
    return {k: "\n".join(v).strip() for k, v in sections.items()}


def estimate_experience_months(experience_text: str) -> int:
    months = 0
    for start, end in _YEAR_RANGE.findall(experience_text):
        end_year = 2026 if not end.isdigit() else int(end)
        months += max(0, (end_year - int(start)) * 12)
    return months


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
            for skill_id in skills.find_in_text(line, min_key_len):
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
