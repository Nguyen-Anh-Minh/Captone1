# 15 — PowerPoint Gap Analysis (Phase 12 §24)

**Đầu vào nhận được 2026-12-06 10:02:** `Hướng_dẫn_Slide__Poster_A0_-_Capstone_Project_2.pptx` (33 slide, đã đọc toàn bộ)
và `Capstone_C1SE100.rar` (13 tài liệu). **Không có file PowerPoint bảo vệ của nhóm** trong gói RAR (danh mục ở
`10_SCRUM_PROCESS_AUDIT.md` §1) → vẫn **không thể** rà từng slide (KEEP / UPDATE / REDESIGN …). Khi có file `.pptx` của
nhóm, chạy lại phần này với bảng `| Slide | Current Message | Accuracy | Missing Evidence | Outdated Content | Design Issue | Recommended Revision |`.

## 1. Quy chuẩn chính thức (từ hướng dẫn, slide 5–6, 17–19)

| Hạng mục | Quy chuẩn | Ghi chú khi đối chiếu với đề bài audit |
|---|---|---|
| Phiên bảo vệ | 30–35 phút: slide ~20–23′ + demo 10–12′ | Đề bài ghi "18–22 phút chưa tính demo" — khớp |
| Khung | 21 slide, 7 phần cố định (mở đầu 1–3, vấn đề 4–6, giải pháp 7–8, kiến trúc 9–10, kỹ thuật & kết quả 11–12, demo 13–14, quản trị 15–18, kết luận 19–21) | `16_POWERPOINT_V2_CONTENT.md` đã sắp theo khung này |
| Khổ / font / cỡ chữ | 16:9 một template; ≤ 2 họ font tiếng Việt; tiêu đề 36–44, nội dung ≥ 20, chú thích ≥ 14 pt | khớp đề bài |
| Mật độ | 1 ý/slide; ≤ 6 dòng hoặc ~40 từ (không tính bảng) | khớp |
| Màu | 1 nền, 1 chữ, 1–2 nhấn; tương phản ≥ 4,5:1 | khớp |
| Sơ đồ | vẽ lại, ≤ 12 khối, chữ trong sơ đồ ≥ 18 pt (slide 19) | khớp |
| Tiêu đề | dạng thông điệp; đọc liền các tiêu đề phải kể được câu chuyện (slide 18) | khớp |
| Cố định | logo, tên phần, số trang cùng vị trí trên mọi slide | **bổ sung** so với đề bài |
| Hiệu ứng | chỉ cho xuất hiện từng ý; không bay/xoay | **bổ sung** |
| Quản trị dự án (slide 14) | số sprint, mục tiêu, **giờ cam kết và giờ hoàn thành**, 1 burndown, phân công theo thành viên; số test case đạt/không đạt; 2–3 rủi ro đã xảy ra | Cần dữ liệu thật từ `04_…Sprint_Backlog & Product_Backlog.xlsx` — chưa giải nén được; không được tự tạo |
| AI (slide 15) | 2 phần: AI trong sản phẩm và AI trong quá trình làm (Giai đoạn · Công cụ · AI làm gì · Nhóm kiểm chứng thế nào); "không trình bày phần AI làm như nhóm tự làm" | Trọng yếu với dự án này (49/108 commit có AI hỗ trợ) |
| Kết luận (slide 16) | mục tiêu ↔ kết quả có số; 2–3 bước tiếp có ưu tiên; slide cuối có QR | — |
| Demo (slide 12–13) | 1 nhân vật, 3–4 tính năng, 1 điểm khác biệt, 1 góc nhìn vai trò khác; phóng trình duyệt 125–150 %; video dự phòng 3–5′ | `19_DEMO_READINESS_CHECKLIST.md` đã cập nhật theo |
| Một bộ số liệu (slide 3, 19) | slide, demo, poster, tài liệu dùng chung số | `13_MASTER_EVIDENCE_REGISTER.csv` |

## 2. Nội dung chắc chắn phải sửa nếu slide cũ có (dựa trên thay đổi code từ 11/2026)

| Nội dung cũ có thể có | Vì sao sai / cũ | Thay bằng |
|---|---|---|
| "Microservices" | modular monolith + AI service, chung MySQL | 03 §1 |
| Triển khai Vercel / Railway / AWS như đang chạy | chỉ Docker Compose trên một máy (Word v1.4 cũng ghi là dự kiến) | `diagrams/04_AS-IS_deployment.mmd` |
| okf-2.0.0, 55 bảng, migrations 0001–0034 | hiện okf-2.1.0, 60 bảng, 0001–0039 | 03 §3b |
| "Độ chính xác matching xx %" | không có nhãn độc lập | E-20/E-21 ghi rõ dữ liệu tổng hợp |
| Tỉ lệ pass gộp tự động + thủ công | phạm vi khác nhau | 09 §1–2 |
| Hiệu năng "1000 người dùng" | không có bằng chứng | 07 |
| Đóng góp theo số commit | tác giả Git ≠ người viết | 12 |
