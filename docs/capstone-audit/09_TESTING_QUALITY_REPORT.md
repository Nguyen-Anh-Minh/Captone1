# 09 — Testing & Quality Report (Phase 9)

Kiểm thử tự động và kiểm thử thủ công được báo cáo **riêng**, không cộng thành một tỉ lệ chung.

## 1. Test tự động trong repository

| Bộ | Số trong repo (đếm tĩnh) | Lần chạy gần nhất | Kết quả | Nguồn |
|---|---|---|---|---|
| Core unit (Jest) | 56 file `*.spec.ts`, ~338 khai báo `it/test` (gồm `it.each`) | 2026-12-06 09:12, image tạm | **321 passed / 321, 55 suites** | `_check/admin-m1/core-test.log` |
| AI (pytest) | ~229 hàm `test_*` (một số tham số hoá) | 2026-12-06: **125 passed** (14 file chọn lọc chạy trong image AI) | Toàn bộ bộ AI: lần đo đầy đủ gần nhất là 284 pass / 19 skip (2026-11-27, REPORTED); CI chạy toàn bộ trên GitHub | `_check/admin-m1/ai-test.log`, `IMPLEMENTATION_PROGRESS.md` |
| Web (node:test) | 4 file, ~15 test | 2026-11-27: 9/9 (REPORTED); pipeline hiện chỉ build + lint web | Build 0, lint 0 (2026-12-06) | `web-build.log`, `web-lint.log` |
| Migration | up → revert → up | 2026-12-06 `MIGTEST_OK` (MySQL tạm từ backup); CI job `migrations` | OK | `migtest.log`, `ci.yml` |
| E2E hệ thống thật | `career-intelligence-smoke.mjs` 33 bước | 2026-11-27 | 33/33 | `IMPLEMENTATION_PLAN.md` checkpoint 2 |
| Smoke sau deploy | `sscip-smoke.ps1` 28 bước | 2026-12-06 09:14 | 28/28 | `_check/smoke.log` |
| Hiệu năng | `api-latency.mjs`, `cv-upload-concurrent.mjs`, `ai-stages.sql` | 2026-12-06 / 11-28 | xem 07 | — |
| Đánh giá AI | `python -m okf.eval`, `compare_okf_v1_v2.py` | 2026-12-06 | xem 05 §4 (nhãn tự đặt / nhãn giả) | — |
| Admin API smoke | `admin-users-smoke.mjs` | **Skipped** mỗi lần chạy pipeline (không đặt biến tài khoản) | Not Executed | `run.log` |

Không có test nào bị sửa assertion để qua trong các lượt s29–s30; test mới chỉ thêm.

## 2. Test thủ công (Excel)

`C1SE.100-TestCase_SCIP_ver1.1.xlsx` (2026-12-03): 179 ca — 168 Pass, 4 Fail, 2 Pending, 5 Not run.
Lưu ý: ver1.0 là bản nhóm gửi; ver1.1 do trợ lý AI bổ sung 62 ca và chạy trên hệ thống local (cần nhóm xác nhận lại
trước khi nộp — xem `10_SCRUM_PROCESS_AUDIT.md`).

## 3. Retest các ca cũ (2026-12-06, sau deploy s30)

| Test ID | Previous Status | Current Status | Actual Result | Evidence | Remaining Issue |
|---|---|---|---|---|---|
| TC-UM-17 | Fail | **Pass (API)** | min 15 000 000 > max 10 000 000 → 400 "Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu."; hồ sơ không đổi | E-RT-01 | Bước 1 của ca ("mở trang hồ sơ, nhập") chưa làm bằng tay trên form → cần 1 lần chạy UI để đóng ca |
| TC-CV-16 | Pending | **Not run lại** | `GET /students/me/cv-review` 200 (có `ai`, `saved`, `rowVersion`); không chạy bước sửa + lưu để không thay đổi dữ liệu CV của tài khoản demo | E-RT-02 | Chạy tay trên tài khoản sinh viên có CV hư cấu |
| TC-AI-03 | Pending | **Pending (chưa làm)** | Không có 4 điểm riêng (tổng, đầy đủ, nội dung, trình bày); chỉ có highlights + tóm tắt | đọc code | Hoặc làm, hoặc sửa phạm vi ca test |
| TC-AI-08 | Fail | **Pass** | Google / gemini-2.0-flash / cv-parse-v3 → 201; lặp lại → 409 "Tổ hợp … đã được đăng ký."; nhật ký `AI_MODEL_REGISTER` SUCCESS; giao diện hiển thị | E-RT-03, `evidence/2026-12-06_admin-ai-ops_model-registry.jpg` | **D-01**: phiên bản prompt có `@` (định dạng hệ thống đang dùng) bị từ chối |
| TC-JB-11 | Fail | **Pass (API)** | POST TOO_HIGH → 200, GET trả lại phản hồi; rating sai 400; tin chưa có điểm 409 | E-RT-04 | Bấm nút trên giao diện + thấy "Cảm ơn bạn": chưa làm bằng tay |
| TC-JB-17 | Fail | **Pass** | Lưu nháp → xoá toàn bộ phiên → đăng nhập lại → banner "Có bản nháp … (bước 3)" → Tiếp tục → "Bước 3/7" | E-RT-05 | Chưa thử trên máy thứ hai thật; nháp > 100 KB → 500 (D-02) |

## 4. ISO/IEC 25010 (ánh xạ bằng chứng, không phải chứng nhận)

| Đặc tính | Bằng chứng chính | Đánh giá |
|---|---|---|
| Functional suitability | 168/179 ca thủ công Pass; ma trận 02 | Tốt, còn 1 chức năng thiếu (TC-AI-03) |
| Performance efficiency | 07: p50 API < 100 ms tuần tự; CV 1,9–10 s | Đủ cho demo; chưa đo tải lớn |
| Reliability | outbox, retry, DLQ, fail-closed PII | Chưa làm thử nghiệm sự cố |
| Security | 06: phân quyền đã thử thật; 3 rủi ro Medium mở | Khá |
| Maintainability | modular monolith, 321 unit test Core, ADR 0001–0008 | Khá; còn mã chết (UI-03, 6 bảng không dùng) |
| Compatibility | Một origin web → API; Docker | Chưa thử trình duyệt khác Chromium |
| Usability / interaction capability | redesign ứng viên, bàn phím menu | Chưa có test người dùng thật |
| Portability / flexibility | Docker Compose một lệnh | Chỉ chạy trên một máy dev |

## 5. Quản lý lỗi

Không thấy GitHub Issues được dùng làm hệ thống quản lý lỗi trong bằng chứng hiện có (`PHAN_CONG.md` yêu cầu tạo Issue).
Lỗi đang được ghi trong tài liệu (`docs/audit/*`, `PROJECT_MEMO.md`). Danh sách lỗi hợp nhất: `14_PRIORITIZED_FIX_BACKLOG.csv`.
