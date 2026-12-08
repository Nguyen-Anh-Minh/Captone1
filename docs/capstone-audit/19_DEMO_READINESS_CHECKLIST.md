# 19 — Demo Readiness Checklist

Hành trình demo 10–12 phút theo hướng dẫn (slide 12–13): bối cảnh ~30″ → luồng chính 6–7′ (3–4 tính năng) → điểm khác biệt 1–2′ → góc nhìn vai trò khác ~2′. Một người thao tác, một người dẫn lời. Hành trình đề xuất, dùng **tài khoản sinh viên mới + CV hư cấu** (không dùng CV của tài khoản demo
sinh viên hiện tại vì trông như CV thật).

## 1. Trước buổi bảo vệ (T-1 ngày)

| # | Việc | Cách kiểm | Trạng thái 2026-12-06 |
|---|---|---|---|
| 1 | Commit + push toàn bộ thay đổi s28–s30 | `git status` sạch, CI xanh | **Chưa** (F-01) |
| 2 | Chạy `sscip-admin-m1.cmd` (đặt `ADMIN_EMAIL/ADMIN_PASSWORD` trong cửa sổ để chạy cả Admin smoke) | `run.log` mọi bước OK | Đã OK 09:15 (Admin smoke bị bỏ qua) |
| 3 | Chuẩn bị 1 CV hư cấu PDF 2 cột (có kinh nghiệm, kỹ năng, chứng chỉ) và 1 CV ảnh | tải thử, PARSED < 15 s | Chưa |
| 4 | Một tin tuyển dụng hợp CV hư cấu đã duyệt | thấy trong "Nổi bật cho bạn" | Chưa |
| 5 | Ollama đang chạy trên máy (che PII) và Internet ổn định (Gemini cho trợ lý) | `/admin/ai-ops` AI Service OK | Kiểm sáng hôm demo |
| 6 | Nếu demo bằng mạng trường: đổi cổng DB/Redis/RabbitMQ/MinIO sang 127.0.0.1 | `docker ps` | Chưa (F-07) |
| 7 | Phương án dự phòng: video quay hành trình + ảnh chụp | file trong `evidence/` | Chưa |
| 8 | Làm nóng hệ thống 5 phút sau khi bật (tránh lỗi kết nối ngay sau khởi động — PF-02) | mở vài trang | — |
| 9 | Chạy thử trên đúng máy + máy chiếu phòng bảo vệ; tắt thông báo, đóng tab thừa, phóng trình duyệt 125–150 % | tập lần 3 (T−1) | Chưa |
| 10 | Mạng dự phòng 4G (trợ lý AI cần Gemini); video demo 3–5′ mở được khi không có mạng | thử mở video offline | Chưa |

## 2. Kịch bản

| Bước | Vai trò | Thao tác | Điểm cần nói | Rủi ro |
|---|---|---|---|---|
| 1 | Sinh viên | Đăng ký, đồng ý xử lý dữ liệu, tải CV hư cấu | 202 ngay, xử lý nền | Mạng chậm → nói trước "đọc CV mất vài giây" |
| 2 | Sinh viên | Mở hồ sơ: kỹ năng, kinh nghiệm theo tháng, xác nhận dữ liệu CV | CV nhiều cột đọc đúng mục | — |
| 3 | Sinh viên | Việc làm → khối vàng "Nổi bật cho bạn" → chi tiết tin | điểm, khoảng, độ phủ, điều kiện bắt buộc; Android ≠ iOS | — |
| 4 | Sinh viên | Lưu tin ♥ → Tổng quan "Việc đã lưu"; bấm "Quá cao/Hợp lý" | phản hồi không đổi điểm | — |
| 5 | Sinh viên | Lộ trình / mô phỏng what-if → ứng tuyển | đơn giữ đúng phiên bản CV | — |
| 6 | HR | Xếp hạng ứng viên của tin, so sánh, đổi trạng thái → mời phỏng vấn | cùng số với sinh viên; nhóm "chưa đủ dữ liệu" | — |
| 7 | Admin | Vận hành AI: hàng đợi, độ trễ, danh mục model, phản hồi điểm; nhật ký kiểm toán | quản trị AI minh bạch | — |

## 3. Không demo

Đăng nhập Google (chưa hỗ trợ), CV scan nhiều cột, 4 điểm phân tích CV (TC-AI-03), tải lớn.
