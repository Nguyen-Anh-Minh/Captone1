"""Universal CV parser: multi-column PDFs, multi-sector headings, experience periods. Synthetic CVs only."""
from __future__ import annotations

from datetime import datetime, timezone

from app.services.cv_parser import (COLUMN_BREAK, estimate_experience_months, extract_text, gutter, heading_of,
                                    layout_lines, split_sections)

NOW = datetime(2026, 11, 1, tzinfo=timezone.utc)


def word(text: str, x0: float, top: float) -> dict:
    return {"text": text, "x0": x0, "x1": x0 + 6.0 * len(text), "top": top, "bottom": top + 10}


def line(text: str, x0: float, top: float) -> list[dict]:
    out, x = [], x0
    for w in text.split():
        out.append(word(w, x, top))
        x += 6.0 * len(w) + 4
    return out


def two_column_page() -> list[dict]:
    """A doctor's sidebar CV: left column skills/education, right column experience; tops aligned like Canva."""
    words = line("NGUYEN VAN A BAC SI DA KHOA", 40, 20)  # full-width title
    left = ["KINH NGHIEM LAM VIEC", "Bac si dieu tri", "Benh vien Da khoa X", "06/2021 - nay",
            "Kham benh noi tru", "Bac si noi tru", "2019 - 2021"]
    right = ["KY NANG", "Lao khoa", "Cham soc giam nhe", "Ho so benh an dien tu", "HOC VAN",
             "Dai hoc Y Duoc", "2013 - 2019"]
    for i, (a, b) in enumerate(zip(left, right)):
        words += line(a, 40, 60 + 16 * i) + line(b, 330, 60 + 16 * i)
    return words


def test_two_columns_are_read_one_after_the_other():
    lines = layout_lines(two_column_page(), 595)
    assert lines[0].startswith("NGUYEN VAN A")
    assert "KINH NGHIEM LAM VIEC" in lines and "KY NANG" in lines
    assert all("KINH NGHIEM" not in l or "KY NANG" not in l for l in lines)  # the old bug: both on one line
    assert lines.index("KY NANG") > lines.index("2019 - 2021")  # right column after the whole left column


def test_sections_of_a_two_column_cv():
    sections = split_sections("\n".join(layout_lines(two_column_page(), 595)))
    assert "Benh vien Da khoa X" in sections["experience"]
    assert "Lao khoa" in sections["skills"] and "Lao khoa" not in sections["experience"]
    assert "Dai hoc Y Duoc" in sections["education"]
    assert estimate_experience_months(sections["experience"], NOW) == 24 + 65  # 2019-2021 + 06/2021-11/2026


def test_dates_aligned_on_the_right_stay_on_their_row():
    """Single-column CV with dates at the right margin: a gutter exists but the right side has no heading."""
    words = line("KINH NGHIEM LAM VIEC", 40, 20)
    for i, (role, period) in enumerate([("Ke toan vien cong ty ABC", "2020 - 2022"),
                                        ("Ke toan tong hop cong ty XYZ", "2022 - 2024"),
                                        ("Kiem toan noi bo", "2024 - nay"), ("Lap bao cao tai chinh", "2019 - 2020")]):
        words += line(role, 40, 40 + 16 * i) + line(period, 470, 40 + 16 * i)
    words += line("KY NANG", 40, 120) + line("Excel MISA thue", 40, 136)
    lines = layout_lines(words, 595)
    assert "Ke toan vien cong ty ABC 2020 - 2022" in lines and COLUMN_BREAK not in lines


def test_single_column_text_has_no_gutter():
    words = []
    for i in range(20):
        words += line("Thuc hien kiem toan bao cao tai chinh cho khach hang doanh nghiep lon", 40, 20 + 14 * i)
    assert gutter(words, 595) is None


def test_text_before_a_columns_first_heading_goes_to_the_private_header():
    text = "\n".join(["KINH NGHIEM", "Ke toan vien", COLUMN_BREAK, "0901 234 567", "KY NANG", "Excel"])
    sections = split_sections(text)
    assert "0901" in sections["header"] and "0901" not in sections["experience"]
    assert sections["skills"] == "Excel"


def test_multi_sector_headings():
    assert heading_of("QUÁ TRÌNH CÔNG TÁC") == "experience"
    assert heading_of("Kinh nghiệm lâm sàng") == "experience"
    assert heading_of("CHỨNG CHỈ HÀNH NGHỀ") == "certifications"
    assert heading_of("Licenses and Certifications") == "certifications"
    assert heading_of("NGHIÊN CỨU KHOA HỌC") == "research"
    assert heading_of("Hoạt động tình nguyện") == "volunteer"
    assert heading_of("Quá trình đào tạo") == "education"
    assert heading_of("Chẩn đoán: viêm phổi") is None  # content with a colon is never a heading


def test_experience_periods():
    assert estimate_experience_months("2019 - 2023", NOW) == 48  # bare years: no inflated guess
    assert estimate_experience_months("06/2020 - 08/2022", NOW) == 26
    assert estimate_experience_months("01/2020 - 12/2020\n06/2020 - 06/2021", NOW) == 17  # overlap counted once
    assert estimate_experience_months("03.2025 – hiện tại", NOW) == 20
    assert estimate_experience_months("Không có mốc thời gian", NOW) == 0


def _pdf(lines: list[tuple[float, float, str]]) -> bytes:
    """Minimal one-page PDF with Helvetica text at (x, y) points: enough for pdfplumber, no PDF library needed."""
    stream = "BT /F1 10 Tf " + " ".join(f"1 0 0 1 {x} {y} Tm ({t}) Tj" for x, y, t in lines) + " ET"
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> "
            "/Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
            f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream"]
    out, offsets = "%PDF-1.4\n", []
    for i, body in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{body}\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n" + "".join(f"{o:010d} 00000 n \n" for o in offsets)
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return out.encode("latin-1")


def test_real_pdf_two_columns_end_to_end():
    left = ["WORK EXPERIENCE", "Staff nurse, City Hospital", "05/2022 - present", "Patient care and triage",
            "Medication administration", "Night shift coordination", "Infection control audits", "Wound care"]
    right = ["SKILLS", "Palliative care", "Geriatrics", "Electronic health records", "EDUCATION",
             "Bachelor of Nursing", "2018 - 2022", "Clinical rotations"]
    rows = [(40, 800, "JANE DOE - REGISTERED NURSE AND CARE COORDINATOR")]
    for i, (a, b) in enumerate(zip(left, right)):
        rows += [(40, 770 - 14 * i, a), (330, 770 - 14 * i, b)]
    sections = split_sections(extract_text(_pdf(rows), "application/pdf"))
    assert "City Hospital" in sections["experience"] and "Geriatrics" in sections["skills"]
    assert "Bachelor of Nursing" in sections["education"] and "Geriatrics" not in sections["experience"]
