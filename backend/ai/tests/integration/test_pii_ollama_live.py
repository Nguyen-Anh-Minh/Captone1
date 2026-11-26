"""Real local Ollama, synthetic CV text only (invented people). Opt-in: OLLAMA_LIVE=1 pytest -m ollama."""
import asyncio
import os

import pytest

from app.core import pii
from app.core.pii import fold, mask_pii_for_llm

pytestmark = [
    pytest.mark.ollama,
    pytest.mark.skipif(os.getenv("OLLAMA_LIVE") != "1", reason="set OLLAMA_LIVE=1 with Ollama running"),
]

CASES = [
    ("Tôi là Trần Minh Khôi. Mentor: anh Võ Thành Đạt. Hiện ở 27 Hoàng Diệu, quận Hải Châu, Đà Nẵng. React, Node.js",
     ["Trần Minh Khôi", "Võ Thành Đạt", "27 Hoàng Diệu"], ["React", "Node.js"]),
    ("Thuc tap tai FPT Software. Truong nhom: Nguyen Thi Thu Trang. Dia chi nha: 112 Tran Phu, Hai Chau",
     ["Nguyen Thi Thu Trang", "112 Tran Phu"], ["FPT Software"]),
    ("HỌ VÀ TÊN: PHAN THỊ NGỌC ÁNH\nKỸ NĂNG: Python, Power BI\nTình nguyện cùng chị ĐỖ MỸ LINH.",
     ["PHAN THỊ NGỌC ÁNH", "ĐỖ MỸ LINH"], ["HỌ VÀ TÊN", "Python", "Power BI"]),
    ("Full name: John Smith\nSkills: Java, Spring Boot, AWS. GPA 3.4/4.", ["John Smith"], ["Full name", "Spring Boot"]),
    ("HỒ SƠ NĂNG LỰC\nPHẠM VI CÔNG VIỆC: API. Học tại THPT Lê Quý Đôn, TP. Hồ Chí Minh.", [],
     ["HỒ SƠ NĂNG LỰC", "PHẠM VI CÔNG VIỆC", "Lê Quý Đôn", "Hồ Chí Minh"]),
    ("Người hướng dẫn Lê Quý Đôn.", ["Lê Quý Đôn"], ["Người hướng dẫn"]),
    ("Đại học tại TP. Hồ Chí Minh.", [], ["Đại học", "TP. Hồ Chí Minh"]),
    ("Địa chỉ nhà riêng tại TP. Hồ Chí Minh.", ["Hồ Chí Minh"], ["Địa chỉ nhà riêng"]),
    ("Nguyễn Văn An làm việc tại FPT Software.", ["Nguyễn Văn An"], ["FPT Software"]),
    ("Người hướng dẫn Trần Văn Bình tại Đại học Duy Tân.", ["Trần Văn Bình"], ["Đại học Duy Tân"]),
    ("Địa chỉ nhà riêng gần THPT Lê Quý Đôn.", ["Lê Quý Đôn"], ["Địa chỉ nhà riêng"]),
    ("Nơi ở hiện tại: Đà Nẵng.", ["Đà Nẵng"], ["Nơi ở hiện tại"]),
    ("Tôi cùng anh Lê Hoàng Nam xây dựng hệ thống cho Công ty TNHH Phần mềm Minh Long bằng Java.",
     ["Lê Hoàng Nam"], ["Công ty TNHH Phần mềm Minh Long", "Java"]),
]


_REAL = pii._ollama_find  # captured at import, before the unit-test fixture replaces it


@pytest.fixture(autouse=True)
def real_ollama(monkeypatch):
    monkeypatch.setattr(pii, "_ollama_find", _REAL)


@pytest.mark.parametrize("text, personal, useful", CASES)
def test_real_ollama_masks_people_and_keeps_cv_terms(text, personal, useful):
    out = asyncio.run(mask_pii_for_llm(text))
    assert [p for p in personal if fold(p) in fold(out)] == []
    assert [u for u in useful if u not in out] == []


def test_real_ollama_long_repetitive_cv_finishes_and_masks():
    """Regression: 80 identical lines used to make the model loop until the 60 s timeout."""
    text = ("Dự án: hệ thống quản lý thư viện bằng Java, Spring Boot và MySQL.\n" * 80
            + "Giảng viên chấm: Bùi Văn Hiếu. Ở 9 Lý Thường Kiệt, quận 1.")
    out = asyncio.run(mask_pii_for_llm(text))
    assert "Bùi Văn Hiếu" not in out and "9 Lý Thường Kiệt" not in out
    assert out.count("Spring Boot") == 80
