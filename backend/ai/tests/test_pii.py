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
