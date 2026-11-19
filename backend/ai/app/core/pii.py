"""PII masking before any text leaves the service (SYS-08, ADR-09, Law 91/2025/QH15).

Two layers use it: the parse step stores a masked copy of the CV sections (`parsed_data.masked`), the only
CV text any LLM call reads, and the LLM Gateway masks every prompt field again.
"""
import re
import unicodedata

# Sections that are never sent anywhere: contact block, personal details and referees.
PRIVATE_SECTIONS = frozenset({"header", "personal", "references"})

_LABELS_PERSONAL = (
    r"địa chỉ|dia chi|address|ngày sinh|ngay sinh|năm sinh|nam sinh|date of birth|d\.?o\.?b|giới tính|gioi tinh|"
    r"gender|quê quán|que quan|hometown|nơi sinh|noi sinh|place of birth|tình trạng hôn nhân|tinh trang hon nhan|"
    r"marital status|số điện thoại|so dien thoai|điện thoại|dien thoai|phone|mobile|sđt|sdt|email|e-mail|cccd|cmnd"
)
_LABELS_PERSON = (
    r"người hướng dẫn|nguoi huong dan|giảng viên hướng dẫn|giang vien huong dan|gvhd|supervisor|mentor|"
    r"người tham chiếu|nguoi tham chieu|reference|referee|người liên hệ|nguoi lien he|contact person|"
    r"quản lý trực tiếp|quan ly truc tiep|line manager|người xác nhận|nguoi xac nhan"
)

# Order matters: labelled values first, ID numbers (exactly 9 or 12 digits) before the looser phone pattern,
# otherwise a 12-digit CCCD starting with 0 would be read as a phone number.
_PATTERNS = [
    (re.compile(rf"(?im)^(\s*[-•*+]?\s*(?:{_LABELS_PERSONAL})\s*[:\-–]\s*)\S.*$"), r"\1[PERSONAL]"),
    (re.compile(rf"(?i)((?:{_LABELS_PERSON})\s*[:\-–]\s*)[^\n,;|()]+"), r"\1[PERSON]"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[EMAIL]"),
    (re.compile(r"(?:https?://)?(?:www\.)?(?:facebook|fb|linkedin|zalo|instagram|tiktok|twitter|x|github|gitlab|"
                r"behance|dribbble)\.(?:com|me|io)/[^\s,;)]+", re.I), "[SOCIAL]"),
    (re.compile(r"(?<![\d.+-])(?:\d{12}|\d{9})(?![\d.-])"), "[ID_NUMBER]"),  # CCCD (12) / CMND (9)
    (re.compile(r"(?:\+?84|0)(?:[\s.-]?\d){9,10}"), "[PHONE]"),
    # Full dates of birth (dd/mm/yyyy, year up to 2010). Study and work periods are mm/yyyy and stay.
    (re.compile(r"\b(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-](?:19\d{2}|200\d|2010)\b"), "[DATE]"),
    # Street addresses: "số 12 đường ...", "12/3 Nguyễn Văn Linh, phường ..., quận ...".
    (re.compile(r"(?i)\b(?:số|so|sn)\s*\d+[\w/]*\s*,?\s*(?:đường|duong|phố|pho|ngõ|ngo|hẻm|hem|kiệt|kiet)\b[^\n;]*"),
     "[ADDRESS]"),
    (re.compile(r"(?i)\b(?:phường|phuong|p\.|xã|thị trấn|thi tran)\s*[^\n,;]{1,40},\s*(?:quận|quan|q\.|huyện|huyen|"
                r"thị xã|thi xa|tp\.?|thành phố|thanh pho)\s*[^\n;]{1,60}"), "[ADDRESS]"),
]


def fold(text: str) -> str:
    """Lower-case text without Vietnamese diacritics ("Nguyễn Đức" -> "nguyen duc")."""
    text = unicodedata.normalize("NFD", text.replace("Đ", "D").replace("đ", "d"))
    return "".join(c for c in text if unicodedata.category(c) != "Mn").lower()


def name_variants(full_name: str | None) -> list[str]:
    """The owner's name as CVs write it: as stored, without diacritics, given name first ("An Nguyen"),
    family + given name ("Nguyễn An"). Longest first so the full name wins over a shorter form."""
    words = (full_name or "").split()
    if not words:
        return []
    forms = {" ".join(words)}
    if len(words) >= 2:
        forms.add(" ".join([words[-1], *words[:-1]]))  # given name first
        forms.add(f"{words[-1]} {words[0]}")
        forms.add(f"{words[0]} {words[-1]}")
    forms |= {fold(f) for f in forms}
    return sorted(forms, key=len, reverse=True)


def _mask_name(text: str, full_name: str | None) -> str:
    for form in name_variants(full_name):
        if len(form) < 4:
            continue  # a 1-3 letter name would mask ordinary words
        pattern = r"\s+".join(re.escape(w) for w in form.split())
        text = re.sub(rf"(?<!\w){pattern}(?!\w)", "[NAME]", text, flags=re.I)
    return text


def mask_pii(text: str, full_name: str | None = None) -> str:
    """Replaces personal details, person names after a label, e-mails, profile links, ID and phone numbers,
    dates of birth, street addresses and the owner's name."""
    for pattern, token in _PATTERNS:
        text = pattern.sub(token, text)
    return _mask_name(text, full_name)


def mask_sections(sections: dict[str, str], full_name: str | None) -> dict[str, str]:
    """Masked copy of the CV sections for LLM use; private sections are dropped, not masked."""
    return {name: mask_pii(text, full_name) for name, text in sections.items()
            if name not in PRIVATE_SECTIONS and text.strip()}
