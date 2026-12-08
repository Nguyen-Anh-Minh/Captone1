# System audit — 2026-12-06 (M6)

Tài liệu tổng của bộ audit M6. Các phần chi tiết:

| Tài liệu | Phạm vi |
|---|---|
| `STUDENT_PORTAL_AUDIT.md` | Cổng ứng viên |
| `HR_PORTAL_AUDIT.md` | Cổng nhà tuyển dụng |
| `ADMIN_PORTAL_AUDIT.md` | Admin Control Center |
| `AI_MATCHING_AUDIT.md` | Đọc CV, OKF, cache, giải thích điểm |
| `DATABASE_AUDIT.md` | Schema, migration, backup, dữ liệu kiểm thử |
| `SECURITY_AUDIT.md` | Xác thực, phân quyền, dữ liệu CV, cấu hình |
| `REAL_WEBSITE_VERIFICATION.md` | Các lần kiểm tra trên hệ thống đang chạy |
| `../evaluation/PERFORMANCE_REPORT.md` | M10, độ trễ |

`PROJECT_AUDIT_REPORT.md` (2026-11-24, nhánh `minh/architecture`) là bản audit trước; các phát hiện của nó đã được xử lý
hoặc chuyển vào các tài liệu trên.

## 1. Kiến trúc thực tế

```
Trình duyệt ─► web (Next.js 14, :3000) ──/api/v1──► Core (NestJS 10, :3001) ──► MySQL 8.4
                                                     │  outbox → RabbitMQ ──► AI (FastAPI, nội bộ :8000)
                                                     │  MinIO (CV, URL ký 300 s)        │  đọc view v_ai_*, ghi match_results
                                                     └──HTTP + X-Internal-Token────────►│  Redis (cache match, highlights)
                                                                                        └► OKF engine (hàm thuần, okf-2.1.0)
```

- Core là modular monolith: 18 module, 158 route, `AuthGuard` toàn cục, lỗi dạng `{code, message}`.
- AI không mở cổng ra ngoài; Core gọi `/internal/ai/*` với token nội bộ; AI đọc dữ liệu qua view có phiên bản.
- Việc chậm (đọc CV, tạo ngân hàng câu hỏi, kế hoạch học) đi qua RabbitMQ, có hàng dead-letter.
- OKF là hàm thuần, không I/O, không LLM: cùng đầu vào → cùng điểm; Sinh viên và HR đọc cùng một kết quả.

## 2. Đánh giá theo mặt

| Mặt | Kết luận | Bằng chứng |
|---|---|---|
| Chức năng | Đủ cho 3 vai trò; 4 chức năng phụ chưa có (lương mong muốn, phản hồi điểm, nháp tin phía server, màn model AI) | test case 12/03: 168/179 Pass |
| Đúng đắn của điểm match | Quy tắc rõ, có khoảng điểm và độ phủ, không giả định level; **chưa có nhãn độc lập** nên chưa nói được "chính xác bao nhiêu" | `SCORING_METHODOLOGY.md`, `MATCHING_BENCHMARK.md`, M11 |
| Bảo mật | Không có lỗ hổng mức Critical tìm thấy trong mã; 1 High chỉ khi chạy trên mạng chung (cổng DB/Redis mở) | `SECURITY_AUDIT.md` |
| Dữ liệu | Migration chỉ thêm, có `down`, backup + thử migration trước mỗi deploy | `DATABASE_AUDIT.md` |
| Hiệu năng | Đa số API p50 < 65 ms; đọc CV vài giây; gợi ý việc chậm khi nhiều người cùng lúc | `PERFORMANCE_REPORT.md` |
| Kiểm thử | Core 309/309 (51 suite), AI 84 test chọn lọc trong pipeline + toàn bộ trong CI, smoke 28/28, E2E 33/33 | `REAL_WEBSITE_VERIFICATION.md` |
| Vận hành | Pipeline một lệnh: backup → build/test → migtest → deploy → smoke; dừng trước deploy nếu một bước lỗi | `_check/sscip-admin-m1.cmd` |

## 3. Rủi ro còn lại (xếp theo ảnh hưởng tới buổi bảo vệ)

| # | Rủi ro | Hướng xử lý |
|---|---|---|
| 1 | Chưa có benchmark nhãn độc lập (M11): không được trình bày điểm OKF như "độ chính xác" | Làm theo `evaluation/M11_REAL_BENCHMARK_RUNBOOK.md`; tới lúc đó trình bày là "điểm có giải thích, chưa hiệu chỉnh" |
| 2 | Tài khoản demo sinh viên giữ một CV trông như thật; DB dev có nhiều tài khoản kiểm thử | Thay bằng CV hư cấu, xoá mềm tài khoản test qua Admin trước khi demo |
| 3 | CV scan / nhiều trang hai cột đọc chưa đúng thứ tự | Parser V5 (máy mới); khi demo dùng CV PDF chữ |
| 4 | Cổng MySQL/Redis/RabbitMQ/MinIO mở `0.0.0.0` | Bind `127.0.0.1` nếu demo ở mạng chung |
| 5 | `forgot-password` / `resend-verification` không giới hạn tần suất | SEC-06 |

## 4. Trạng thái các mốc M1–M11 (2026-12-06)

Xem bảng trong `docs/IMPLEMENTATION_PLAN.md`.
