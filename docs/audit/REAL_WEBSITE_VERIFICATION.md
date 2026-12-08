# Real website verification (M6)

Kiểm tra trên **hệ thống đang chạy** (Docker trên máy dev: web :3000 → Core → RabbitMQ → AI → MySQL/Redis/MinIO), không
phải test đơn vị. Mỗi dòng ghi ngày, công cụ, kết quả thật. Không có dòng nào là "đáng lẽ chạy được".

## 1. Các lượt kiểm tra

| Ngày | Lượt | Công cụ | Kết quả |
|---|---|---|---|
| 2026-11-27 | Career Intelligence E2E: đọc 8 CV tổng hợp (có CV bác sĩ 2 cột), giải thích okf-2, Android ≠ iOS, gợi ý việc, CV không kinh nghiệm, CV không đọc được, nộp đơn, xếp hạng HR, Student = HR, nhóm thiếu dữ liệu, mở danh tính, 403 khác công ty, RBAC admin 403/401, không lộ PII đầu CV trong match/recommend/talent | `scripts/e2e/career-intelligence-smoke.mjs` | **33/33 PASS** |
| 2026-11-27 | Lỗi tìm được nhờ E2E: `/match/recommended` lần đầu vượt timeout 30 s | như trên | FIXED (8.68 s → 0.18 s), chạy lại PASS |
| 2026-11-28 | TC-CV-CONCURRENT-001 kịch bản A: 1 sinh viên, 8 file PDF thật cùng lúc vào 1 CV | `cv-upload-concurrent.mjs` + SQL chỉ đọc + đếm object MinIO | **PASS**: 8/8 nhận, 8/8 PARSED, số phiên bản khớp, `version_no` không trùng, checksum khớp file |
| 2026-11-28 | TC-CV-CONCURRENT-001 kịch bản B: 8 sinh viên, mỗi người 1 file cùng lúc | như trên | **PASS**: 8/8 PARSED, 0 lỗi 5xx, đọc chéo CV người khác 403 (8/8), gợi ý việc dùng đúng CV của mình |
| 2026-11-28 | TC-PERF-API-001: độ trễ 11 API, tuần tự và 10 đồng thời | `api-latency.mjs` | Đo xong, xem `docs/evaluation/PERFORMANCE_REPORT.md` |
| 2026-12-01 | Nhiều HR một công ty (0038): mời 2/10, gỡ 1 (tài khoản bị khoá), mời trùng 409, tự gỡ 400, nhật ký ADD/REMOVE | trình duyệt + API | PASS |
| 2026-12-03 | Bộ test case `C1SE.100-TestCase_SCIP_ver1.1.xlsx` (Student, HR, Admin) | trình duyệt + API | 179 ca: **168 Pass, 4 Fail, 2 Pending, 5 Not run** (§2) |
| 2026-12-06 | Pipeline trước khi deploy s28: backup DB, Core build/lint/test, Web build + tsc, AI 84 test, migration trên MySQL tạm từ bản backup | `sscip-admin-m1.cmd` | Tất cả = 0 / OK |
| 2026-12-06 | Smoke sau deploy s28: health, header bảo mật, proxy web → Core, đăng nhập 3 vai trò, CV, hồ sơ đồng bộ CV, gợi ý việc, highlights, lộ trình, level kỹ năng, lời mời, danh sách tin, match 1 tin, HR: tin, tìm ứng viên, ứng viên; Admin: stats, ai-logs, hàng đợi, ngân hàng câu hỏi, tin chờ duyệt; hồ sơ công khai bật/tắt; chặn dò mật khẩu (5 lần 401 rồi 429) | `sscip-smoke.ps1` | **28/28 PASS** |
| 2026-12-06 | Build s29 + đo lại hiệu năng | `sscip-admin-m1.cmd`, `sscip-perf.cmd` | Pipeline OK (AI 125 test pass trong image); độ trễ + p50/p95 từng giai đoạn AI trong PERFORMANCE_REPORT; 35 lỗi kết nối mã 0 ngay sau deploy (PF-02) |
| 2026-12-06 | Xoá mềm tài khoản kiểm thử qua Admin | trình duyệt (`/admin/users`, thao tác hàng loạt) | 37/37 thành công (6 `e2e.*`, 26 `cvperf.*`, 4 `perf.*`, `hr-member-test`); tài khoản `*@demo.sscip.local` giữ nguyên |
| 2026-12-06 | Tràn ngang giao diện ứng viên ở 375 / 768 / 1366 px | trình duyệt + script đo iframe | 1 lỗi (`/jobs?tab=match` 521 px ở 375 px) → FIXED s28. Kiểm tra lại sau s28: nhóm tự làm |

## 2. Các ca chưa đạt (lượt 2026-12-03) — 4 ca Fail đã có bản sửa s30, cần chạy lại sau build

| Ca | Kết quả | Nguyên nhân | Ghi chú |
|---|---|---|---|
| TC-UM-17 lương mong muốn min > max | Fail | Hồ sơ chưa có trường lương, cấp bậc, hình thức làm việc | Tính năng chưa làm (STUDENT_PORTAL_AUDIT SP-07) |
| TC-AI-08 đăng ký model AI | Fail | Không có màn quản lý model; cấu hình OKF chỉ đọc theo thiết kế | Nên sửa kỳ vọng ca test (ADMIN_PORTAL_AUDIT AD-04) |
| TC-JB-11 phản hồi điểm match | Fail | Chưa có nút phản hồi | SP-08 |
| TC-JB-17 bản nháp tin mở ở máy khác | Fail | Nháp chỉ lưu trong trình duyệt | HR-07 |
| TC-CV-16 sửa và xác nhận dữ liệu CV | Pending | Ca viết trước khi có `/student/profile/cv-review` | Cần chạy lại, nhiều khả năng Pass |
| TC-AI-03 4 điểm phân tích CV | Pending | Chỉ có highlights + tóm tắt | SP-09 |
| TC-UM-38, TC-UM-39, TC-AP-26, TC-AD-23, TC-AD-24 | Not run | Chưa có tài khoản MEMBER đã đặt mật khẩu / chưa làm | Có kiểm tra trong mã và test đơn vị |

## 3. Chưa xác minh trên web thật (thay đổi 2026-12-06, chờ build)

| Thay đổi | Đã kiểm bằng | Cần trên web |
|---|---|---|
| okf-2.1.0 (đổi khoá cache), chứng chỉ trong câu phủ định | `test_okf_v2.py`, `test_okf_relevance.py` (50 test OKF pass ở môi trường làm việc) | Pipeline chạy lại AI test trong image; mở 1 tin có yêu cầu chứng chỉ, xem điểm được tính lại với nhãn `okf-2.1.0` (HR: "Gợi ý của AI (okf-2.1.0)") |
| PARSER_VERSION 4 ("chưa dùng X" không còn là kỹ năng X) | `test_cv_negation.py` | Áp dụng khi CV được tải lại |
| Ẩn thanh điểm khi chưa đủ dữ liệu (`recommended-jobs.tsx`) | kiểm cú pháp | Nhóm tự xem trên `/jobs?tab=match` với tài khoản có CV chưa đủ dữ liệu |
| Giao diện s28 | build OK, smoke 28/28 | Nhóm tự xem (đã thống nhất 2026-12-06) |

## 4. Ghi nhận phụ từ smoke 2026-12-06

Hàng đợi `ai.assessment-bank` có 1 tin nhắn trong dead-letter (`dead: 1`): một lần tạo ngân hàng câu hỏi bằng AI đã
thất bại hẳn. Không ảnh hưởng chức năng khác; xem chi tiết ở `/admin/ai-ops`.
