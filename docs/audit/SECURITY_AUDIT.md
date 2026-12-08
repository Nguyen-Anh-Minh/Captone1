# Security audit — 2026-12-06 (M6)

Phạm vi: Core API (NestJS), AI Service (FastAPI), web (Next.js), `docker-compose.yml`, dữ liệu CV. Đọc code trên
nhánh `feature/career-intelligence-platform` (HEAD `9239bc3` + s28 chưa commit) và chạy lại bảng phân quyền bằng script
(`/home/claude/routes.py`, tách `@Controller`/`@Roles`/`@Public` của 25 controller). Không có pentest, không quét
dependency bằng công cụ ngoài (không có mạng để cài); phần đó ghi là **chưa làm**.

Mức độ: Critical / High / Medium / Low. Trạng thái: OK (đã đúng), FIXED, OPEN (chưa sửa, có đề xuất), ACCEPTED (chấp nhận
cho môi trường đồ án, có lý do).

## 1. Kết quả tổng hợp

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| SEC-01 | Phân quyền mặc định: `AuthGuard` là `APP_GUARD` toàn cục; route không `@Public()` đều cần JWT | — | OK |
| SEC-02 | 158 route Core: ADMIN 67, STUDENT 48, BUSINESS 24, PUBLIC 12, mọi vai trò đã đăng nhập 7 | — | OK (xem §2) |
| SEC-03 | Tài khoản bị khoá / xoá mềm: `AccountStateService.allows` kiểm tra ở **mỗi** request, không chờ access token hết hạn | — | OK |
| SEC-04 | Mật khẩu bcrypt cost 10; refresh token 48 byte ngẫu nhiên, chỉ lưu SHA-256, xoay vòng mỗi lần refresh | — | OK |
| SEC-05 | Đăng nhập chống dò mật khẩu: 5 lần sai/email, 30 lần/IP trong 15 phút (`LoginThrottle`) | Medium | OK, giới hạn: bộ đếm trong RAM 1 tiến trình |
| SEC-06 | `forgot-password` và `resend-verification` không giới hạn tần suất → có thể spam email người khác | Medium | OPEN |
| SEC-07 | Dùng lại refresh token đã thu hồi chỉ trả 401, không thu hồi cả chuỗi phiên (không phát hiện token bị đánh cắp) | Low | OPEN |
| SEC-08 | Access + refresh token lưu ở `localStorage` (`sscip.session`): một lỗi XSS đọc được cả hai | Medium | ACCEPTED (không có `dangerouslySetInnerHTML`; React tự escape) — đề xuất cookie httpOnly khi triển khai thật |
| SEC-09 | Cookie vai trò chỉ dùng cho điều hướng (`middleware.ts`); quyền thật do Core kiểm tra | — | OK |
| SEC-10 | Header bảo mật API: nosniff, `X-Frame-Options: DENY`, CSP `default-src 'none'`, bỏ `X-Powered-By` | — | OK |
| SEC-11 | Web (Next.js) không đặt CSP / `X-Frame-Options` cho trang HTML | Low | OPEN |
| SEC-12 | `ValidationPipe` whitelist + `forbidNonWhitelisted` + transform: trường lạ bị từ chối 400 | — | OK |
| SEC-13 | Upload CV: tối đa 10 MB, kiểm tra **nội dung** file (chữ ký `%PDF-`, ZIP cho DOCX…), không tin đuôi/MIME khai báo | — | OK (TC-CV-CONCURRENT-001: 8/8 file đúng quy tắc) |
| SEC-14 | Tải CV qua URL ký MinIO 300 giây; HR mở CV được ghi `cv_access_logs`, sinh viên xem được nhật ký | — | OK |
| SEC-15 | Đọc chéo CV giữa sinh viên: 403 (đo thật 8/8 ở TC-CV-CONCURRENT-001) | — | OK |
| SEC-16 | Nội dung CV không gửi LLM bên ngoài trừ khi `LLM_ALLOW_CV_CONTENT=true` (mặc định `false`); trước khi chấm, tên chủ CV và phần đầu CV bị che | — | OK |
| SEC-17 | So khớp `X-Internal-Token` bằng `!==` / `!=` (không so sánh hằng thời gian) | Low | OPEN — chỉ gọi trong mạng Docker, AI không mở cổng ra ngoài |
| SEC-18 | `InternalGuard` của Core không còn route nào dùng (AI đọc dữ liệu qua view `v_ai_*`) | Low | OPEN (mã thừa, xoá được) |
| SEC-19 | `docker-compose.yml` mở MySQL 3306, Redis 6379 (không mật khẩu), RabbitMQ 5672/15672, MinIO 9000/9001 ra `0.0.0.0` | High khi chạy trên mạng chung | ACCEPTED cho máy dev; khi demo ở mạng trường nên bind `127.0.0.1:` |
| SEC-20 | Bí mật: Core dừng khởi động nếu thiếu `JWT_ACCESS_SECRET`/`INTERNAL_SERVICE_TOKEN`; không có secret trong mã nguồn; push guard chặn `.env.local/.prod/.dev` | — | OK |
| SEC-21 | Hồ sơ công khai `/public/profiles/:slug`: slug cắt 32 ký tự, sinh viên chọn phần chia sẻ, đổi được link | — | OK |
| SEC-22 | Đăng ký: sinh viên ACTIVE ngay, chưa xác thực email vẫn đăng nhập được; doanh nghiệp PENDING tới khi Admin duyệt | Low | ACCEPTED (quyết định nhóm, ST-01) |
| SEC-23 | Quét dependency (npm audit / pip-audit) | — | CHƯA LÀM: máy không có mạng cài công cụ |

## 2. Bảng phân quyền (route Core)

Sinh bằng script đọc decorator; con số là số route, không phải số màn hình.

| Nhóm | Số route | Ghi chú |
|---|---|---|
| PUBLIC | 12 | `auth/register, login, verify-email, resend-verification, forgot-password, reset-password, refresh`; `home/summary`; `jobs`, `jobs/:id`; `industries`; `public/profiles/:slug` |
| Mọi vai trò đã đăng nhập | 7 | `auth/logout`, `auth/me`, 4 route `notifications` (lọc theo `user.id`), `GET /skills` (danh mục) |
| STUDENT | 48 | `students/me/*`, `cvs/*`, `match/*`, `applications` (nộp, xem, rút), `students/me/interviews`, `assistant/chat` |
| BUSINESS | 24 | `companies/me/*` (hồ sơ công ty, tin, ứng viên, dashboard, xếp hạng, phỏng vấn, thành viên HR), `PATCH applications/:id/status` |
| ADMIN | 67 | `admin/*` (người dùng, doanh nghiệp, tin, kiểm duyệt, tri thức, AI ops, ngân hàng câu hỏi) |

Không có route ADMIN nào thiếu `@Roles(ADMIN)` [Chắc chắn — kiểm bằng script, không phải đọc tay]. Kiểm tra quyền
**theo dữ liệu** (doanh nghiệp A không xem ứng viên của B) nằm trong service; đã thử thật: E2E 33/33 ngày 2026-11-27 có ca
"cross-company 403", và s19 kiểm tra HR thành viên bị khoá sau khi bị xoá khỏi công ty.

## 3. Đề xuất sửa (theo thứ tự)

1. SEC-06: dùng lại `LoginThrottle` (theo email + IP) cho `forgot-password` và `resend-verification`; vẫn trả 204 để không lộ email tồn tại.
2. SEC-19: khi demo ngoài máy cá nhân, đổi `ports` thành `127.0.0.1:3306:3306`… (không ảnh hưởng dữ liệu, không cần `down -v`).
3. SEC-08/SEC-11: khi triển khai thật — refresh token trong cookie httpOnly + SameSite, CSP cho web.
4. SEC-07, SEC-17, SEC-18: nhỏ, gom vào một lượt dọn mã.
