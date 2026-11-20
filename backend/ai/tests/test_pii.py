import pytest

from app.core.pii import mask_pii


@pytest.mark.parametrize("raw, expected", [
    ("mail a.nguyen+cv@gmail.com now", "mail [EMAIL] now"),
    ("call 0912 345 678", "call [PHONE]"),
    ("call 0912.345.678", "call [PHONE]"),
    ("call +84 912 345 678", "call [PHONE]"),
    ("CCCD 079201001234", "CCCD [ID_NUMBER]"),
    ("CMND 201234567", "CMND [ID_NUMBER]"),
    ("fb https://facebook.com/nguyen.a", "fb [SOCIAL]"),
    ("in https://www.linkedin.com/in/nguyen-a", "in [SOCIAL]"),
])
def test_masks_each_kind(raw, expected):
    assert mask_pii(raw) == expected


@pytest.mark.parametrize("text", [
    "GPA 3.45, 2021-2025, 6 months at FPT, Python 3.11",
    "Score 850/990 TOEIC",
])
def test_keeps_ordinary_cv_numbers(text):
    assert mask_pii(text) == text


def test_masks_owner_name_case_insensitively():
    assert mask_pii("NGUYEN VAN A - Developer", full_name=" Nguyen Van A ") == "[NAME] - Developer"
    assert mask_pii("Developer", full_name="  ") == "Developer"


from app.core.pii import mask_sections, name_variants  # noqa: E402


@pytest.mark.parametrize("raw, expected", [
    ("Địa chỉ: 12 Lê Lợi, Hải Châu", "Địa chỉ: [PERSONAL]"),
    ("- Ngày sinh: 05/08/2003", "- Ngày sinh: [PERSONAL]"),
    ("Sinh ngày 05/08/2003 tại Huế", "Sinh ngày [DATE] tại Huế"),
    ("Người hướng dẫn: ThS. Trần Thị B, ĐH Duy Tân", "Người hướng dẫn: [PERSON], ĐH Duy Tân"),
    ("code: github.com/an-nguyen/cv", "code: [SOCIAL]"),
    ("ở số 12 đường Lê Duẩn, Đà Nẵng", "ở [ADDRESS]"),
    ("phường Hòa Khánh, quận Liên Chiểu, Đà Nẵng", "[ADDRESS]"),
])
def test_masks_personal_details(raw, expected):
    assert mask_pii(raw) == expected


@pytest.mark.parametrize("text", [
    "Thực tập 01/2023 - 06/2024 tại FPT Software",
    "Dự án quản lý kho, Đà Nẵng, 2024",
    "Công nghệ: NestJS, MySQL, Docker",
])
def test_keeps_periods_places_and_skills(text):
    assert mask_pii(text, "Nguyễn Văn An") == text


def test_masks_name_written_without_diacritics_or_reversed():
    assert "An Nguyen" in name_variants("Nguyễn Văn An") or "an nguyen" in name_variants("Nguyễn Văn An")
    out = mask_pii("NGUYEN VAN AN; An Nguyễn; nguyen an", "Nguyễn Văn An")
    assert out == "[NAME]; [NAME]; [NAME]"


def test_mask_sections_drops_private_sections():
    out = mask_sections({"header": "x@y.com", "personal": "Nam", "references": "TS. A", "skills": "Python",
                         "summary": " "}, None)
    assert out == {"skills": "Python"}
