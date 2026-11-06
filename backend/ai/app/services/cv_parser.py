"""CV parsing (Design §3.2): text extraction -> sections -> skills -> structured JSON."""
from __future__ import annotations

import io
import re
from typing import Any

from .skill_normalizer import SkillDictionary

SECTION_HEADINGS = {
    "education": ["education", "học vấn", "trình độ học vấn"],
    "experience": ["experience", "work experience", "kinh nghiệm", "kinh nghiệm làm việc"],
    "projects": ["projects", "dự án"],
    "skills": ["skills", "technical skills", "kỹ năng"],
    "languages": ["languages", "language", "ngoại ngữ", "ngôn ngữ"],
    "certifications": ["certifications", "certificates", "chứng chỉ"],
}
_YEAR_RANGE = re.compile(r"(20\d{2}|19\d{2})\s*[-–]\s*(20\d{2}|19\d{2}|present|nay|hiện tại)", re.I)


class CvParseError(Exception):
    pass


def extract_text(data: bytes, mime_type: str) -> str:
    if mime_type == "application/pdf":
        import pdfplumber
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            text = "\n".join(page.extract_text() or "" for page in pdf.pages)
    else:
        import docx
        text = "\n".join(p.text for p in docx.Document(io.BytesIO(data)).paragraphs)
    if len(text.strip()) < 200:
        raise CvParseError("The file has too little text (scanned or empty CV?)")
    return text


def split_sections(text: str) -> dict[str, str]:
    sections: dict[str, list[str]] = {"header": []}
    current = "header"
    for line in text.splitlines():
        key = line.strip().lower().rstrip(":")
        hit = next((name for name, heads in SECTION_HEADINGS.items() if key in heads), None)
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
    # Prefer evidence in explicit skills/language sections, then scan the rest of
    # the CV as before. Many real CVs mention tools in project/work descriptions
    # or use headings that are not in SECTION_HEADINGS.
    preferred_lines = "\n".join(
        part for part in (sections.get("skills"), sections.get("languages")) if part
    ).splitlines()
    search_lines = preferred_lines + text.splitlines()
    found: dict[int, str] = {}
    for line in search_lines:
        for skill_id, _ in skills.find_in_text(line).items():
            found.setdefault(skill_id, line.strip()[:300])
    parsed = {
        # Preserve the text under detected headings verbatim. Core displays these
        # extracted facts to the CV owner; it does not infer profile preferences.
        "sections": {k: v[:4000] for k, v in sections.items() if v.strip()},
        "experience_months": estimate_experience_months(sections.get("experience", "")),
        "raw_text": text[:20000],
        "skills": [skills.names[sid] for sid in found],
    }
    return parsed, found
