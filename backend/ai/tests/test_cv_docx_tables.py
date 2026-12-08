"""DOCX CVs built from tables (common Word templates): their text must be read (1,000-CV test, 08/12/2026)."""
import io

import docx

from app.core.pii import mask_pii
from app.services.cv_parser import extract_text

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _docx() -> bytes:
    d = docx.Document()
    d.add_heading("Nguyễn Văn Thử", 0)
    t = d.add_table(rows=1, cols=2)
    t.cell(0, 0).text = "Email: thu.nguyen@example.com"
    t.cell(0, 1).text = "KỸ NĂNG\nReactJS, TypeScript"
    merged = d.add_table(rows=1, cols=2)
    merged.cell(0, 0).merge(merged.cell(0, 1)).text = "KINH NGHIỆM LÀM VIỆC"
    d.add_paragraph("Sau bảng: Dự án cuối khóa với Node.js, Git và nhiều nội dung khác để đủ độ dài văn bản. " * 4)
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def test_docx_tables_are_read_in_order_and_merged_cells_once():
    text = extract_text(_docx(), DOCX)
    assert "thu.nguyen@example.com" in text and "ReactJS, TypeScript" in text
    assert text.count("KINH NGHIỆM LÀM VIỆC") == 1
    assert text.index("Email:") < text.index("KINH NGHIỆM") < text.index("Sau bảng")


def test_house_number_address_is_masked():
    assert "Lê Duẩn" not in mask_pii("hiện ở số nhà 12 đường Lê Duẩn, Đà Nẵng")
