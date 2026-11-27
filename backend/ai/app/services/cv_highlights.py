"""CV highlights for the profile: AI structuring of the parsed sections, with a rule-based fallback.

Built in the background after parsing (CV_PIPELINE_PLAN P1) from `parsed_data.masked`: the masked copy without
the header, personal-details and references sections (S1); the LLM Gateway masks the prompt once more.
An AI result is cached on the CV version, so a new CV gets new highlights and an old one keeps its own.
"""
from __future__ import annotations

import re

from ..adapters.llm_gateway import CV_HIGHLIGHTS, LlmGateway
from ..core.pii import PRIVATE_SECTIONS
from ..schemas.cv_highlights import Certification, CvHighlights, CvHighlightsData, Education, Experience, Project

MAX_INPUT_CHARS = 9000
_GPA = re.compile(r"\b(?:GPA|CPA|điểm trung bình(?: tích lũy)?|diem trung binh)\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?\s*(?:/\s*(?:4|10)(?:[.,]0)?)?)", re.I)
_BULLET = re.compile(r"^\s*[-•*+▪●◦–]\s*")
_AWARD = re.compile(r"giải|giai|award|prize|học bổng|hoc bong|scholarship|thành tích|thanh tich|top \d|huy chương", re.I)


def cv_text(sections: dict[str, str]) -> str:
    """Section text for the model; private sections (contacts, personal details, referees) never leave the service."""
    parts = [f"## {name}\n{text.strip()}" for name, text in sections.items()
             if name not in PRIVATE_SECTIONS and text.strip()]
    return "\n\n".join(parts)[:MAX_INPUT_CHARS]


def _lines(text: str | None) -> list[str]:
    return [_BULLET.sub("", line).strip() for line in (text or "").splitlines() if len(line.strip()) > 2]


def rule_based(sections: dict[str, str]) -> CvHighlights:
    """Deterministic fallback when the model is unavailable: one entry per CV line, nothing invented."""
    all_text = "\n".join(sections.values())
    gpa = _GPA.search(all_text)
    certification_lines = _lines(sections.get("certifications"))
    return CvHighlights(
        source="RULES",
        summary=" ".join(_lines(sections.get("summary")))[:800] or None,
        gpa=gpa.group(1).replace(" ", "") if gpa else None,
        education=[Education(school=line[:200]) for line in _lines(sections.get("education"))[:6]],
        experience=[Experience(role=line[:200]) for line in _lines(sections.get("experience"))[:10]],
        projects=[Project(name=line[:200]) for line in _lines(sections.get("projects"))[:10]],
        achievements=([line[:300] for line in _lines(sections.get("achievements"))]
                      + [line[:300] for line in certification_lines if _AWARD.search(line)])[:12],
        certifications=[Certification(name=line[:200]) for line in certification_lines if not _AWARD.search(line)][:12],
        activities=[line[:300] for line in _lines(sections.get("activities"))][:10],
        languages=[line[:120] for line in _lines(sections.get("languages"))][:8],
        research=[line[:300] for line in _lines(sections.get("research"))][:8],
        volunteer=[line[:300] for line in _lines(sections.get("volunteer"))][:8],
    )


async def extract(gateway: LlmGateway, sections: dict[str, str], full_name: str | None) -> CvHighlights:
    text = cv_text(sections)
    if not text:
        return rule_based(sections)
    data = await gateway.complete(CV_HIGHLIGHTS, {"cv": text}, CvHighlightsData, request_type="CV_HIGHLIGHTS",
                                  full_name=full_name, timeout=60.0)
    return CvHighlights(source="AI", **data.model_dump())
