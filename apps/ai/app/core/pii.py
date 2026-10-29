"""PII masking before any text leaves the service (SYS-08)."""
import re

_PATTERNS = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[EMAIL]"),
    (re.compile(r"(?:\+?84|0)(?:[\s.-]?\d){9,10}"), "[PHONE]"),
    (re.compile(r"\b\d{9}(?:\d{3})?\b"), "[ID_NUMBER]"),          # CMND / CCCD
    (re.compile(r"https?://(?:www\.)?(?:facebook|fb)\.com/\S+", re.I), "[SOCIAL]"),
]


def mask_pii(text: str, full_name: str | None = None) -> str:
    for pattern, token in _PATTERNS:
        text = pattern.sub(token, text)
    if full_name:
        text = re.sub(re.escape(full_name), "[NAME]", text, flags=re.I)
    return text
