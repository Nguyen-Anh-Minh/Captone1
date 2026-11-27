"""OCR path of CV parsing (ADR-0007): images and scanned PDFs go through Tesseract, the text through the normal
pipeline. The tesseract binary is faked here (subprocess), so the test runs without it installed."""
from __future__ import annotations

import io
import subprocess

import pytest
from PIL import Image

from app.services import cv_parser, ocr
from app.services.cv_parser import CvParseError, extract_text

CV_TEXT = ("NGUYEN VAN A\nKỸ NĂNG\nKotlin, Android, REST API, Git, Firebase\nKINH NGHIỆM\n"
           "Thực tập Android tại công ty phần mềm, phát triển ứng dụng mua sắm, tích hợp API và thông báo đẩy.\n"
           "DỰ ÁN\nỨng dụng ghi chú bằng Kotlin và Jetpack Compose, lưu dữ liệu ngoại tuyến, đồng bộ Firebase.\n")


def png_bytes(width=600, height=800) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), "white").save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
def fake_tesseract(monkeypatch):
    calls = []

    def run(cmd, input, capture_output, timeout, check):  # noqa: A002 - mirrors subprocess.run
        calls.append({"cmd": cmd, "width": Image.open(io.BytesIO(input)).width})
        return subprocess.CompletedProcess(cmd, 0, stdout=CV_TEXT.encode(), stderr=b"")

    monkeypatch.setattr(ocr, "available", lambda: True)
    monkeypatch.setattr(ocr.subprocess, "run", run)
    return calls


def test_png_cv_is_read_by_ocr_in_vietnamese_and_english(fake_tesseract):
    text = extract_text(png_bytes(), "image/png")
    assert "Kotlin" in text
    cmd = fake_tesseract[0]["cmd"]
    assert cmd[:3] == ["tesseract", "stdin", "stdout"] and "vie+eng" in cmd
    assert fake_tesseract[0]["width"] >= 1800          # small photos are enlarged before OCR


def test_ocr_text_goes_through_the_normal_parser(fake_tesseract):
    from app.services.skill_normalizer import SkillDictionary
    d = SkillDictionary.from_rows([(1, "Kotlin"), (2, "Android"), (3, "Git")], [])
    parsed, found = cv_parser.parse_cv(extract_text(png_bytes(), "image/jpeg"), d)
    assert {"Kotlin", "Android", "Git"} <= set(found.values()) | {d.names[i] for i in found}


def test_too_little_text_from_an_image_fails_with_advice(monkeypatch):
    monkeypatch.setattr(ocr, "available", lambda: True)
    monkeypatch.setattr(ocr.subprocess, "run",
                        lambda *a, **k: subprocess.CompletedProcess(a, 0, stdout=b"blurry", stderr=b""))
    with pytest.raises(CvParseError, match="chụp thẳng"):
        extract_text(png_bytes(), "image/png")


def test_missing_tesseract_is_a_clear_failure(monkeypatch):
    monkeypatch.setattr(ocr, "available", lambda: False)
    with pytest.raises(CvParseError, match="chưa cài OCR"):
        extract_text(png_bytes(), "image/png")


def test_broken_image_is_rejected(monkeypatch):
    monkeypatch.setattr(ocr, "available", lambda: True)
    with pytest.raises(CvParseError, match="hỏng"):
        extract_text(b"\x89PNG\r\n\x1a\nnot really", "image/png")


def test_scanned_pdf_falls_back_to_ocr(monkeypatch, fake_tesseract):
    class Page:
        width = 595

        def extract_words(self, **_kw):  # pdfplumber API used by the layout reader: a scan has no words
            return []

        def extract_text(self):
            return ""

        def to_image(self, resolution):
            return type("Img", (), {"original": Image.new("RGB", (1000, 1400), "white")})()

    class Pdf:
        pages = [Page(), Page(), Page(), Page()]

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    import pdfplumber
    monkeypatch.setattr(pdfplumber, "open", lambda _f: Pdf())
    text = extract_text(b"%PDF-1.7 scanned", "application/pdf")
    assert "Kotlin" in text
    assert len(fake_tesseract) == 3                   # CV_OCR_MAX_PAGES


def test_pdf_with_text_does_not_use_ocr(monkeypatch, fake_tesseract):
    class Page:
        width = 595

        def extract_words(self, **_kw):  # no coordinates in this fake: the layout reader falls back to the text
            return []

        def extract_text(self):
            return CV_TEXT

    class Pdf:
        pages = [Page()]

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    import pdfplumber
    monkeypatch.setattr(pdfplumber, "open", lambda _f: Pdf())
    assert "Kotlin" in extract_text(b"%PDF-1.7", "application/pdf")
    assert fake_tesseract == []
