"""OCR for CV images and scanned PDFs (ADR-0007).

Tesseract runs inside the AI container: the picture never leaves the machine. The recognised text then follows the
normal pipeline (sections -> skills -> masking), so an LLM still only ever reads the masked text (BUSINESS_RULES §2a).
No Python wrapper: the `tesseract` binary is called directly (stdin -> stdout), one page at a time.
"""
from __future__ import annotations

import io
import shutil
import subprocess

from ..config import settings


class OcrError(Exception):
    """OCR could not run or produced nothing usable; the message is shown to the student."""


def available() -> bool:
    return shutil.which(settings.ocr_binary) is not None


def _prepare(image) -> bytes:
    """Upright, grey, at least ~1800 px wide (Tesseract reads small phone screenshots badly), as PNG bytes."""
    from PIL import ImageOps

    image = ImageOps.exif_transpose(image).convert("L")
    if image.width < 1800:
        scale = 1800 / image.width
        image = image.resize((1800, max(1, int(image.height * scale))))
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    return buf.getvalue()


def image_to_text(image) -> str:
    """Text of one PIL image."""
    if not available():
        raise OcrError("Máy chủ chưa cài OCR nên chưa đọc được CV dạng ảnh. Hãy tải CV dạng PDF/DOCX có chữ.")
    try:
        done = subprocess.run(
            [settings.ocr_binary, "stdin", "stdout", "-l", settings.ocr_languages, "--psm", "3"],
            input=_prepare(image), capture_output=True, timeout=settings.ocr_timeout_seconds, check=False)
    except subprocess.TimeoutExpired as exc:
        raise OcrError("Đọc ảnh CV quá lâu. Hãy dùng ảnh nhỏ hơn hoặc file PDF/DOCX.") from exc
    if done.returncode != 0:
        raise OcrError("Không đọc được ảnh CV (OCR lỗi). Hãy thử ảnh khác hoặc file PDF/DOCX.")
    return done.stdout.decode("utf-8", errors="replace")


def image_bytes_to_text(data: bytes) -> str:
    from PIL import Image, UnidentifiedImageError

    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise OcrError("Tệp ảnh bị hỏng hoặc không đúng định dạng JPG/PNG.") from exc
    return image_to_text(image)


def pdf_pages_to_text(pdf) -> str:
    """OCR of the first CV_OCR_MAX_PAGES pages of an open pdfplumber document (a scanned PDF has no text layer)."""
    texts = []
    for page in pdf.pages[: settings.ocr_max_pages]:
        texts.append(image_to_text(page.to_image(resolution=settings.ocr_pdf_dpi).original))
    return "\n".join(texts)
