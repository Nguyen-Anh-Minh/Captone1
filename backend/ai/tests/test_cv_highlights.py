"""CV highlights: header never sent, rule-based fallback reads GPA/awards/certificates from the CV only."""
import asyncio
import json
from typing import Any

from app.adapters.llm_gateway import LlmCompletion, LlmGateway
from app.services.cv_highlights import cv_text, extract, rule_based
from app.services.cv_parser import heading_of

SECTIONS = {
    "header": "Nguyễn Văn A\na@gmail.com | 0905123456",
    "education": "Đại học Duy Tân - Kỹ thuật phần mềm\nGPA: 3.45/4",
    "projects": "- Website bán hàng (React, Node.js)\n- App quản lý chi tiêu",
    "certifications": "- TOEIC 750\n- Giải Nhì Olympic Tin học 2024",
    "achievements": "- Học bổng khuyến khích học tập 2023",
}


async def no_log(*_: Any, **__: Any) -> None:
    return None


def test_header_with_contacts_is_never_part_of_the_model_input():
    text = cv_text(SECTIONS)
    assert "gmail" not in text and "0905" not in text and "## projects" in text


def test_rule_based_fallback_reads_only_what_the_cv_says():
    out = rule_based(SECTIONS)
    assert out.source == "RULES" and out.gpa == "3.45/4"
    assert [p.name for p in out.projects] == ["Website bán hàng (React, Node.js)", "App quản lý chi tiêu"]
    assert [c.name for c in out.certifications] == ["TOEIC 750"]
    assert out.achievements == ["Học bổng khuyến khích học tập 2023", "Giải Nhì Olympic Tin học 2024"]


def test_ai_extraction_is_validated_and_labelled():
    class Provider:
        prompt = ""

        async def complete(self, prompt: str) -> LlmCompletion:
            Provider.prompt = prompt
            return LlmCompletion(text=json.dumps({"gpa": "3.45/4", "projects": [{"name": "Website bán hàng", "technologies": ["React"]}]}), model="fake")

    out = asyncio.run(extract(LlmGateway(Provider(), log_usage=no_log), SECTIONS, "Nguyễn Văn A"))
    assert out.source == "AI" and out.projects[0].technologies == ["React"]
    assert "0905123456" not in Provider.prompt


def test_achievement_headings_are_recognised():
    assert heading_of("THÀNH TÍCH") == "achievements"
    assert heading_of("Giải thưởng") == "achievements"
    assert heading_of("Dự án thực tế") == "projects"
