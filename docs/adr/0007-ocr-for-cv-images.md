# ADR-0007: OCR cho CV dạng ảnh bằng Tesseract chạy trong AI service

**Bối cảnh.** Sinh viên thường chỉ có CV dạng ảnh chụp hoặc PDF scan. Trước đây hệ thống từ chối (chỉ nhận PDF/DOCX có chữ, PDF ít hơn 200 ký tự bị báo lỗi). Hai hướng: (1) gửi ảnh cho Gemini đọc, (2) OCR ngay trong máy.

**Quyết định.** Dùng **Tesseract** (gói `tesseract-ocr`, `tesseract-ocr-vie`) cài trong image của AI service, gọi trực tiếp binary (không thêm thư viện Python). Core nhận thêm `image/jpeg`, `image/png` (kiểm tra magic bytes, đuôi file và MIME phải khớp nhau, ≤ 10 MB từ 2026-11-26). AI:
- ảnh JPG/PNG → OCR (xoay theo EXIF, chuyển xám, phóng tới ~1800 px);
- PDF không có lớp chữ (dưới 200 ký tự) → OCR `CV_OCR_MAX_PAGES` (3) trang đầu ở `CV_OCR_PDF_DPI` (200);
- chữ OCR đi tiếp **đúng quy trình cũ**: tách mục → kỹ năng → che dữ liệu cá nhân → LLM chỉ đọc bản đã che.

**Vì sao không dùng Gemini đọc ảnh.** Ảnh không che được trước khi gửi, sẽ đưa nguyên tên, SĐT, email ra ngoài, trái BUSINESS_RULES §2a và thông báo đồng ý ST-20; demo cũng cần mạng.

**Hệ quả.**
- Image AI nặng thêm khoảng 100 MB; mỗi trang OCR mất vài giây (CPU).
- Độ chính xác kém hơn với CV thiết kế nhiều cột, chữ trên nền màu, ảnh mờ hoặc nghiêng: khi đọc được dưới 200 ký tự, phiên bản CV chuyển `FAILED` với hướng dẫn chụp lại hoặc dùng PDF/DOCX, không đoán.
- Không hỗ trợ HEIC/WebP (ảnh iPhone mặc định là HEIC: cần xuất sang JPG).
- Biến môi trường: `CV_OCR_BINARY`, `CV_OCR_LANGUAGES` (`vie+eng`), `CV_OCR_MAX_PAGES`, `CV_OCR_PDF_DPI`, `CV_OCR_TIMEOUT_SECONDS`.
