# 06 — Security & Privacy Audit (Phase 6)

Chỉ kiểm trên máy dev local. Không pentest, không quét dependency bằng công cụ ngoài (máy không có mạng cài công cụ:
**Dependency vulnerabilities = NOT VERIFIED**). Bản chi tiết: `docs/audit/SECURITY_AUDIT.md` (bảng phân quyền 158 route
đọc bằng script).

## 1. Câu hỏi bắt buộc

| Câu hỏi | Kết quả | Bằng chứng | Trạng thái |
|---|---|---|---|
| Student A xem CV Student B? | Không: 403 | TC-CV-CONCURRENT-001 (2026-11-28): 8/8 lần đọc chéo → 403 | VERIFIED |
| HR xem ứng viên ngoài phạm vi? | Không: doanh nghiệp khác → 403; tìm ứng viên chỉ thấy người bật cho phép, danh tính ẩn tới khi đồng ý lời mời | E2E 2026-11-27 "cross-company 403", "identity reveal" | VERIFIED |
| Student gọi API Admin / HR? | 403 / 403 | thử thật 2026-12-06: `GET /admin/users` 403, `GET /companies/me/job-draft` 403 | VERIFIED |
| HR gọi API Student / Admin? | 403 / 403 | thử thật 2026-12-06 | VERIFIED |
| Không token? | 401 | thử thật 2026-12-06 | VERIFIED |
| URL file CV công khai? | Không: bucket private, URL ký hết hạn 300 s | `storage.service.ts:56` | VERIFIED (code) |
| Tài khoản bị khoá dùng token cũ? | Bị chặn ở request kế tiếp (`AccountStateService.allows` mỗi request) và refresh bị từ chối | `auth.guard.ts:35`, `auth.service.ts:129-136`; s19: thành viên bị gỡ → LOCKED, không đăng nhập được | VERIFIED |
| CV gốc gửi ra AI bên ngoài? | Không theo cấu hình hiện tại: chỉ bản đã che, và chỉ khi `LLM_ALLOW_CV_CONTENT=true` (đang `false`); OKF chạy trong máy | `config.py:30`, `pii.py` | VERIFIED (code + log: không có `CV_HIGHLIGHTS` sau 2026-11-28) |
| Che PII lỗi thì có gửi tiếp? | Không: fail-closed (`PiiMaskingUnavailable`) | `pii.py` | VERIFIED (code + `test_pii_ollama.py`) |
| Log chứa PII / secret? | Nhật ký Admin lọc khoá `pass|token|secret|hash|cv_text|content`; log ứng dụng không in CV | `audit.service.ts safeSummary` | Có khả năng cao — chưa quét toàn bộ log container |

## 2. Security Risk Matrix

| ID | Risk | Evidence | Affected Module | Severity | Impact | Reproduction | Recommended Fix | Verification Status |
|---|---|---|---|---|---|---|---|---|
| SR-01 | `forgot-password`, `resend-verification` không giới hạn tần suất | `auth.service.ts:115,152` | auth | Medium | Spam email người khác | Gọi liên tục `POST /auth/forgot-password` | Dùng `LoginThrottle` theo email + IP, vẫn trả 204 | VERIFIED (code) |
| SR-02 | Token lưu `localStorage` | `lib/auth/session.ts` | web | Medium | XSS (nếu có) đọc được token | — | Refresh token trong cookie httpOnly khi triển khai thật | VERIFIED (code); không tìm thấy `dangerouslySetInnerHTML` |
| SR-03 | Cổng MySQL, Redis (không mật khẩu), RabbitMQ, MinIO mở `0.0.0.0` | `docker-compose.yml` | hạ tầng | High khi chạy trên mạng chung | Người cùng mạng truy cập DB/Redis | — | Bind `127.0.0.1:` khi demo ở mạng trường | VERIFIED (cấu hình) |
| SR-04 | Dùng lại refresh token đã thu hồi chỉ trả 401, không thu hồi cả chuỗi | `auth.service.ts:129-136` | auth | Low | Không phát hiện token bị đánh cắp | — | Thu hồi mọi token của user khi gặp token đã dùng | VERIFIED (code) |
| SR-05 | Web không có CSP / X-Frame-Options | `next.config.mjs` | web | Low | Clickjacking | — | Thêm header ở Next | VERIFIED (code) |
| SR-06 | So sánh `X-Internal-Token` không hằng thời gian | `ai/app/api/deps.py:10` | AI | Low | Chỉ trong mạng Docker | — | `hmac.compare_digest` | VERIFIED (code) |
| SR-07 | Mặc định cấu hình AI chứa thông tin đăng nhập dev | `ai/app/config.py:8,10` | AI | Low | Lộ mẫu mật khẩu dev | — | Bỏ giá trị mặc định | VERIFIED (code) |
| SR-08 | Body JSON > 100 KB trả 500 thay vì 413 | thử thật: PUT job-draft 120 KB → 500 | Core (body parser + filter) | Low | Thông báo lỗi sai, có thể lộ là lỗi máy chủ | PUT body lớn | Map lỗi body parser → 413/400 trong `AllExceptionsFilter` | VERIFIED (runtime); FIXED s32 (`fromBodyParser`, chờ build) |
| SR-09 | Prompt injection trong CV | OKF không dùng LLM; trợ lý dùng hồ sơ đã che | AI | Low | Có thể lái câu trả lời trợ lý | — | Thử bộ CV có câu lệnh | NOT VERIFIED |
| SR-10 | Recall của bộ che PII | `pii.py` regex + Ollama | AI | Medium | Tên/địa chỉ lạ có thể lọt | — | Bộ test 20–30 CV hư cấu đo tỉ lệ sót | NOT VERIFIED |
| SR-11 | Dependency vulnerabilities | — | toàn bộ | — | — | — | `npm audit`, `pip-audit` khi có mạng | NOT VERIFIED |

## 3. Đã đúng (không phải "an toàn vì có JWT")

Phân quyền mặc định đóng (`APP_GUARD`); 0 route ADMIN thiếu `@Roles(ADMIN)` (script); `ValidationPipe` whitelist +
`forbidNonWhitelisted` (mass assignment bị chặn); SQL dùng tham số `?` (không thấy nối chuỗi từ input người dùng trong
các truy vấn đã đọc — NOT VERIFIED toàn bộ); bcrypt cost 10; refresh token 48 byte, chỉ lưu SHA-256, xoay vòng;
upload kiểm nội dung file; nhật ký Admin trong cùng transaction.
