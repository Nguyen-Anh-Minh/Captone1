# 16 — PowerPoint V2 Content (Phase 12 §25–26)

Bám **khung 21 slide và phân bổ thời gian** của `Hướng dẫn Slide & Poster A0 – Capstone Project 2` (slide 5–6, 17–19):
phiên 30–35 phút = slide ~20–23 phút + demo 10–12 phút (slide 13–14). Người trình bày: NEED TEAM CONFIRMATION (mỗi người
1–2 phần liền mạch, theo hướng dẫn slide 19). Số liệu chỉ lấy từ `13_MASTER_EVIDENCE_REGISTER.csv`.

Quy chuẩn bắt buộc (hướng dẫn slide 17): 16:9, một template; ≤ 2 họ font có tiếng Việt (vd. Be Vietnam Pro + Roboto);
tiêu đề 36–44 pt, nội dung ≥ 20 pt, chú thích ≥ 14 pt, chữ trong sơ đồ ≥ 18 pt; ≤ 6 dòng hoặc ~40 từ; 1 màu nền, 1 màu
chữ, 1–2 màu nhấn, tương phản ≥ 4,5:1; logo, tên phần, số trang cố định; hiệu ứng chỉ cho xuất hiện từng ý.

| # | Phần (thời gian khung 35′) | Tiêu đề = thông điệp | Nội dung trên slide | Số liệu (Evidence) | Hình | Không đưa lên |
|---|---|---|---|---|---|---|
| 1 | Mở đầu (~1′ cho 1–3) | SCIP giúp sinh viên biết mình hợp việc nào, vì sao, và cần học gì | Tên + 1 dòng mô tả, C1SE.100, GVHD ThS. Nguyễn Mạnh Đức, ngày bảo vệ | — | ảnh trang chủ thật | tên trường/khoa đọc lại |
| 2 | | Bài trình bày đi qua 6 phần | 6 mục (dùng lại làm thanh tiến độ) | — | — | mục lục nhiều cấp |
| 3 | | 5 thành viên, mỗi người một luồng nghiệp vụ | ảnh, họ tên, vai trò Scrum, phần việc chính | 12 §4 (sau khi ký) | ảnh | số commit |
| 4 | Vấn đề (~3′ cho 4–6) | Sinh viên nộp CV mà không biết vì sao không hợp | 1 số liệu **có nguồn** (lấy từ Proposal nếu có nguồn) hoặc 1 câu chuyện người dùng; tác động lên sinh viên / HR | NEED SOURCE (Proposal) | — | số không ghi nguồn |
| 5 | | Công cụ hiện có lọc theo từ khoá hoặc chấm điểm không giải thích | bảng 3–4 tiêu chí: giải thích điểm · lộ trình học · bảo vệ dữ liệu CV · cùng số cho SV và HR | — | bảng | tên đối thủ chưa kiểm chứng |
| 6 | | Mục tiêu đo được trong phạm vi 3 vai trò | 3–4 mục tiêu có số (lấy từ Project Plan / Proposal); làm / không làm (OAuth, triển khai cloud, app mobile) | NEED Project Plan | — | mục tiêu chung chung |
| 7 | Giải pháp (~4′ cho 7–8) | SCIP giúp sinh viên [biết mức phù hợp] bằng [điểm OKF có giải thích + lộ trình] | câu giá trị; sơ đồ ngữ cảnh: SV, HR, Admin + Gemini, Ollama, email | — | sơ đồ ngữ cảnh | toàn bộ user story |
| 8 | | Mỗi vai trò có 3–4 tính năng cốt lõi, ★ = sẽ demo | bảng vai trò × tính năng; ghi rõ cái nào là định hướng | 02 §1 | bảng | tính năng chưa làm như đã xong (TC-AI-03) |
| 9 | Kiến trúc (~5′ cho 9–10) | Tách AI khỏi API chính để xử lý CV không làm chậm người dùng | C4 mức 2 ≤ 12 khối; 1 quyết định + đánh đổi (outbox + RabbitMQ: không mất sự kiện / trễ ~2 s) | E-24 | `diagrams/01_AS-IS_container.mmd` vẽ lại | "microservices"; Vercel/Railway như đang chạy |
| 10 | | Một MySQL 60 bảng, đơn ứng tuyển giữ đúng phiên bản CV | mỗi công nghệ 1 dòng lý do (Next.js, NestJS, FastAPI, MySQL, RabbitMQ, Redis, MinIO, Ollama, Gemini); ERD 6–10 thực thể | E-25, E-26 | `diagrams/05_AS-IS_ERD_core.mmd` | ERD 60 bảng |
| 11 | Kỹ thuật & kết quả (~5′ cho 11–12) | Từ CV đến điểm: chỉ bản đã che PII mới tới LLM, điểm do OKF tính | pipeline: upload → hàng đợi → đọc/OCR → che PII → OKF; ví dụ 69 % [48–91 %] | E-14, E-23 | sơ đồ pipeline | công thức đầy đủ (để phụ lục) |
| 12 | | OKF tăng NDCG@10 từ 0,843 lên 0,914 trên dữ liệu tổng hợp; chưa có nhãn độc lập | bảng: chỉ số · okf-1.1 (baseline) · okf-2.x · mục tiêu; dataset 300 tin × 12 persona, nhãn tự đặt; mẫu 8 cặp giảm 0,969 → 0,920; hạn chế | E-20, E-21, E-22 | biểu đồ cột có nhãn trục | chữ "độ chính xác cao" |
| 13 | Demo (~11′ cho 13–14) | Từ CV đến lời mời phỏng vấn trong 4 bước | nhân vật + mục tiêu; 4 bước theo `19_DEMO_READINESS_CHECKLIST.md` | — | — | đi lần lượt menu |
| 14 | | (Demo trực tiếp) | màn hình demo; video dự phòng 3–5′ | — | — | — |
| 15 | Quản trị dự án (~4′ cho 15–18) | [n] sprint, hoàn thành [x]/[y] giờ cam kết | tổng quan sprint, 1 burndown, phân công | **NEED**: `04_Sprint_Backlog & Product_Backlog.xlsx` (chưa giải nén được) — không tự tạo số | burndown | sprint backlog nguyên bảng |
| 16 | | 321/321 unit test Core; 168/179 ca thủ công đạt, 4 ca lỗi đã sửa và kiểm lại | 2 bảng tách tự động / thủ công; lỗi nghiêm trọng còn mở: 0 P0 | E-01, E-04, E-06..E-10 | bảng | "coverage 100%"; tỉ lệ gộp |
| 17 | | AI viết phần lớn code giai đoạn cuối; nhóm kiểm chứng bằng test và chạy thật | 2 nửa: AI trong sản phẩm (OKF không dùng LLM; Gemini cho trợ lý, câu hỏi, kế hoạch học; Ollama che PII) · AI trong quá trình (bảng Giai đoạn · Công cụ · AI làm gì · Nhóm kiểm thế nào); 49/108 commit | E-28, E-29 | bảng | trình bày phần AI làm như nhóm tự làm |
| 18 | | 3 rủi ro đã xảy ra và cách xử lý | vd. lỗi timeout gợi ý việc 30 s (sửa 8,68 → 0,18 s); CI đỏ do test AI lệch hợp đồng (sửa); điểm 48 % sai do đọc CV 2 cột (parser theo cột) | E-13, `PROJECT_MEMO.md` | — | danh sách 22 lỗi |
| 19 | Kết luận (~2′ cho 19–21) | Đạt mục tiêu chức năng; mục tiêu đánh giá độc lập chưa đạt | bảng mục tiêu ↔ kết quả có số | 13 | bảng | — |
| 20 | | 3 bước tiếp theo theo thứ tự | (1) nhãn chấm mù M11; (2) Parser V5 cho CV scan; (3) triển khai cloud + bảo mật token | 14 | — | "mở rộng thêm tính năng" |
| 21 | | Cảm ơn — mời hội đồng đặt câu hỏi | QR tới repo/demo (quét thử trước) | — | QR | slide "Thank you" trống |

**Đổi so với bản trước của file này:** sắp lại theo đúng khung 21 slide của hướng dẫn (thêm slide Nội dung, tách Kịch
bản demo / Demo trực tiếp, gộp Bảo mật + Hiệu năng vào slide 11–12 và phụ lục để giữ ~20 phút trình bày).

## Phụ lục phản biện (không trình chiếu nếu không được hỏi)

A1 Container · A2 Deployment (1 máy) · A3 Module view (18 module Core) · A4 ERD chi tiết · A5 Ràng buộc & index · A6 Sequence
upload CV · A7 Sequence matching · A8 Workflow ứng tuyển · A9 Công thức OKF · A10 Ví dụ truy vết · A11 Xử lý lỗi AI · A12
Bảo mật: phép thử 403/401, fail-closed PII, rủi ro mở · A13 Hiệu năng chi tiết (p50/p95, điều kiện đo) · A14 RTM · A15 Danh
sách lỗi · A16 Sprint evidence (khi có file) · A17 Đóng góp thành viên (đã ký) · A18 Giới hạn & hướng phát triển.

## Poster A0 (hướng dẫn slide 21–24) — dùng cùng số liệu

Dọc 841 × 1189 mm, PDF/X nhúng font, ảnh ≥ 150 dpi, CMYK, lề ≥ 25 mm; tên dự án 90–120 pt, tiêu đề mục 44–60 pt, nội dung
24–32 pt, chú thích ≥ 18 pt; ≤ 800 từ; 40 % hình / 40 % chữ / 20 % trắng. 9 vùng: (1) vấn đề — câu chuyện người dùng;
(2) mục tiêu đo được; (3) câu giá trị + tính năng theo vai trò; (4) sơ đồ kiến trúc (lớn nhất); (5) 3–4 ảnh giao diện
thật (Việc làm có thẻ vàng, giải thích điểm, HR xếp hạng, Admin vận hành AI); (6) pipeline CV → OKF; (7) bảng chỉ số
(E-20/21 ghi rõ dữ liệu tổng hợp; E-11, E-14); (8) kết luận + 3 bước tiếp; (9) QR repo/demo.
