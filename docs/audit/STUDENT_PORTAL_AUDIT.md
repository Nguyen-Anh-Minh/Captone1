# Student portal audit — 2026-12-06 (M6)

Phạm vi: các trang ứng viên (`frontend/src/app/(public)`), API `students/me/*`, `cvs/*`, `match/*`, `applications`
phía sinh viên, trợ lý. Nguồn: mã nguồn hiện tại (s28 đã build 2026-12-06), lượt chạy test case 2026-12-03
(`C1SE.100-TestCase_SCIP_ver1.1.xlsx`), đo độ trễ 2026-11-28 và kiểm tra tràn ngang 2026-12-06. Giao diện sau s28 do
nhóm tự xem lại trên trình duyệt; tài liệu này không khẳng định phần nhìn của s28.

## 1. Bản đồ chức năng

| Khu vực | Trang | API chính | Trạng thái |
|---|---|---|---|
| Tổng quan | `/student` | `students/me/profile`, `match/recommended`, `applications/me` | Có |
| Việc làm | `/jobs`, `/jobs/:id`, tab "Phù hợp với bạn" | `jobs`, `match`, `match/recommended` | Có; điểm OKF có khoảng, độ phủ, điều kiện bắt buộc |
| Hồ sơ & CV (menu thả xuống) | `/student/profile`, `/student/cv`, `/student/profile/cv-review` | `students/me/profile`, `cvs/*`, `students/me/cv-review` | Có; xác nhận học vấn/kinh nghiệm/chứng chỉ không bị ghi đè khi đọc lại CV |
| Định hướng nghề | `/career` (DNA, bản đồ dịch chuyển, radar, what-if) | `students/me/career/*`, `match/simulate` | Có; `/skill-trends` cũ (dữ liệu cứng) chuyển hướng về `/career?tab=radar` |
| Đánh giá kỹ năng | `/assessments`, `/assessments/:attemptId` | `students/me/assessments*`, `skill-levels` | Có; kết quả bài đánh giá là nguồn duy nhất xác minh level; ngân hàng câu hỏi AI chưa được Admin duyệt được tính thấp hơn |
| Lộ trình | `/roadmap` | `students/me/roadmap*` | Có |
| Đơn ứng tuyển | `/applications` | `applications/me`, `withdraw`, `students/me/interviews` | Có |
| Trợ lý | `/assistant` | `assistant/chat` | Có |
| Hồ sơ công khai | `/p/:slug` | `public/profiles/:slug` | Có; chọn phần chia sẻ, đổi link, hết hạn |

## 2. Phát hiện

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| SP-01 | Sinh viên và HR nhìn **cùng một** kết quả OKF (cùng `match_results`, cùng giải thích) | — | OK (E2E 11-27 "Student = HR numbers") |
| SP-02 | Nguyện vọng (nơi làm, lĩnh vực) hiển thị riêng, không đổi điểm OKF (`preference-fit.ts`) | — | OK |
| SP-03 | Thẻ "Việc phù hợp với bạn" vẽ thanh điểm tạm tính cả khi CV chưa đủ dữ liệu | Low | FIXED 2026-12-06 (`recommended-jobs.tsx`: ẩn thanh, màu trung tính khi `INSUFFICIENT`) |
| SP-04 | Danh sách gợi ý tràn ngang ở 375 px (521 px) | Medium | FIXED s28 |
| SP-05 | `/skill-trends` hiển thị số liệu cứng như số thật | High (sai sự thật) | FIXED s28 (chuyển hướng) |
| SP-06 | Menu "Hồ sơ & CV", "Thêm", tài khoản: điều khiển bằng bàn phím (mũi tên, Home/End, Esc trả focus) | — | Có từ s28; nhóm tự kiểm tra trên trình duyệt |
| SP-07 | Hồ sơ chưa có lương mong muốn, cấp bậc, hình thức làm việc (TC-UM-17 Fail) | Medium | FIXED 2026-12-06 (s30, chờ build): migration 0039, kiểm tra tối đa ≥ tối thiểu ở giao diện, DTO và CHECK của DB; nhãn "Đạt / thấp hơn mức lương bạn muốn" cạnh điểm, không vào điểm OKF |
| SP-08 | Không có nút phản hồi điểm match "Quá cao/Quá thấp" (TC-JB-11 Fail) | Low | FIXED 2026-12-06 (s30, chờ build): Quá cao / Hợp lý / Quá thấp + ghi chú ở chi tiết tin, lưu `ai_feedback` (1 phản hồi / điểm hiện tại), Admin xem ở `/admin/ai-ops` |
| SP-09 | Phân tích CV chưa có 4 điểm riêng (tổng, đầy đủ, nội dung, trình bày) (TC-AI-03 Pending) | Low | OPEN — hiện có highlights + tóm tắt |
| SP-10 | TC-CV-16 (sửa và xác nhận dữ liệu CV) ghi Pending trong file test ngày 12/03 nhưng màn `/student/profile/cv-review` đã có từ M8 | — | Cần cập nhật file test (ca đã lỗi thời) |
| SP-11 | `GET /students/me/roadmap/skills/:id/plan` có tác dụng phụ (xếp hàng việc AI tạo kế hoạch học) dù là GET | Low | OPEN — nên đổi thành POST khi có dịp đổi API |
| SP-12 | CV nhiều trang hai cột và CV scan nhiều cột đọc chưa đúng thứ tự | Medium | OPEN — thuộc Parser V5 (máy mới) |
| SP-14 | Việc đã lưu chỉ thấy được qua trái tim trên từng thẻ | Low | ADDED 2026-12-06: trang `/student/saved` (lọc đang tuyển / đã ngừng, sắp xếp), khối "Việc đã lưu" + ô số liệu ở Tổng quan, mục trong menu Việc làm |
| SP-15 | Việc phù hợp CV không nổi bật trong danh sách việc làm | Low | ADDED 2026-12-06: thẻ vàng + ngôi sao cho các việc trong "Việc phù hợp với bạn" (đủ dữ liệu để chấm), khối "Nổi bật cho bạn" đầu trang |
| SP-13 | Câu phủ định "chưa dùng X" trước đây vẫn tính là có kỹ năng X | Low | FIXED 2026-12-06 (PARSER_VERSION 4, cùng danh sách với OKF) |

## 3. Hiệu năng phía sinh viên (đo 2026-11-28, máy dev)

`GET /match/recommended` p50 152 ms / p95 320 ms tuần tự, 1398 / 1510 ms khi 10 người gọi cùng lúc;
`GET /students/me/cv-review` 21 / 28 ms. Chi tiết và cách đo lại: `docs/evaluation/PERFORMANCE_REPORT.md`.
