"""PII masking before any text leaves the service (SYS-08, ADR-09, Law 91/2025/QH15)."""
import re

# Order matters: ID numbers (exactly 9 or 12 digits) are masked before the looser phone pattern,
# otherwise a 12-digit CCCD starting with 0 would be read as a phone number.
_PATTERNS = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[EMAIL]"),
    (re.compile(r"https?://(?:www\.)?(?:facebook|fb|linkedin|zalo)\.(?:com|me)/\S+", re.I), "[SOCIAL]"),
    (re.compile(r"(?<![\d.+-])(?:\d{12}|\d{9})(?![\d.-])"), "[ID_NUMBER]"),  # CCCD (12) / CMND (9)
    (re.compile(r"(?:\+?84|0)(?:[\s.-]?\d){9,10}"), "[PHONE]"),
]


def mask_pii(text: str, full_name: str | None = None) -> str:
    """Replaces e-mails, social profile links, ID numbers, phone numbers and the owner's name."""
    for pattern, token in _PATTERNS:
        text = pattern.sub(token, text)
    if full_name and full_name.strip():
        text = re.sub(re.escape(full_name.strip()), "[NAME]", text, flags=re.I)
    return text
