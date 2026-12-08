# Admin Control Center audit — 2026-12-06 (M6)

Phạm vi: `/admin/*` (8 trang), 67 route Core có `@Roles(ADMIN)`. Nguồn: mã nguồn hiện tại, test đơn vị Core
(`admin-*.spec.ts`, pipeline 2026-12-06: build/lint/test = 0), lượt test case 2026-12-03 (Admin: 24 ca, 22 Pass,
2 Not run).

## 1. Bản đồ chức năng

| Trang | Chức năng | Nhật ký (`admin_audit_logs`) |
|---|---|---|
| `/admin` | Số liệu tổng (`admin/stats`) | — |
| `/admin/users` | Tạo, sửa, khoá/mở khoá, duyệt, đổi vai trò, xoá mềm/khôi phục, gửi link đặt lại mật khẩu (Admin không thấy, không đặt mật khẩu), xuất CSV, thao tác hàng loạt, thu hồi phiên | `USER_CREATE/UPDATE/LOCK/UNLOCK/APPROVE/DELETE/RESTORE/PASSWORD_RESET/ROLE_CHANGE/EXPORT` |
| `/admin/companies` | Xác minh, yêu cầu bổ sung, tạm ngừng / mở lại (tin của công ty bị ẩn/hiện theo) | `COMPANY_REQUEST_INFO/SUSPEND/UNSUSPEND` |
| `/admin/moderation`, `/admin/jobs` | Duyệt / từ chối tin (từ chối nếu HR đã sửa tin trong lúc Admin đọc: 409 theo `contentHash`), đóng / mở lại, xuất CSV, cờ chất lượng tin (`NO_SKILLS`, `NO_SALARY`, `SHORT_DESCRIPTION`…) | `APPROVE/REJECT/JOB_CLOSE/JOB_REOPEN/JOB_EXPORT` |
| `/admin/knowledge` | Ngành, cây nghề, kỹ năng, alias, quan hệ kỹ năng, map lĩnh vực, đề xuất, trùng lặp, nhập/xuất | `knowledge_audit_logs` riêng |
| `/admin/assessment-banks` | Duyệt / ngừng ngân hàng câu hỏi AI | có |
| `/admin/ai-ops` | Hàng đợi, nhật ký AI, CV đọc lỗi (thử lại), **cấu hình OKF chỉ đọc** (phiên bản, trọng số, quy tắc) | `CV_PARSE_RETRY` |
| `/admin/audit-logs` | Lọc nhật ký theo hành động/người/thời gian | — |

## 2. Phát hiện

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| AD-01 | Mọi route `admin/*` có `@Roles(ADMIN)` (kiểm bằng script, không có ngoại lệ) | — | OK |
| AD-02 | Khoá tài khoản có hiệu lực ngay ở request kế tiếp (không chờ token hết hạn) và thu hồi refresh token | — | OK |
| AD-03 | Admin không xoá cứng người dùng; xoá mềm giữ CV, đơn, nhật ký | — | OK |
| AD-04 | Cấu hình OKF chỉ đọc: đổi trọng số = phát hành phiên bản OKF mới (có test, có benchmark), không đổi lúc chạy | — | OK (quyết định thiết kế). TC-AI-08 (đăng ký model AI) — FIXED 2026-12-06 (s30, chờ build): "Danh mục model AI" ở `/admin/ai-ops`, mỗi tổ hợp nhà cung cấp/model/phiên bản/prompt một lần (409), có nhật ký `AI_MODEL_REGISTER/RETIRE`, đối chiếu với model đang chạy theo nhật ký |
| AD-05 | Cấu hình OKF giờ trả thêm `relevanceRules` (ngưỡng heuristic kinh nghiệm liên quan) | — | FIXED 2026-12-06 (`okf/engine.py` `method`) |
| AD-06 | TC-AD-23 (tạo tài khoản) và TC-AD-24 (yêu cầu bổ sung thông tin công ty) chưa chạy trên web | Low | OPEN — có test đơn vị phía Core, chưa có bằng chứng chạy thật |
| AD-07 | Bước "Admin API smoke" trong pipeline bị bỏ qua vì không đặt `ADMIN_EMAIL/ADMIN_PASSWORD` trong cửa sổ chạy | Low | OPEN — muốn chạy: đặt 2 biến này trong cửa sổ cmd trước khi chạy `sscip-admin-m1.cmd` (không ghi vào file) |
| AD-08 | Danh mục model là danh mục quản trị: AI Service vẫn đọc model từ biến môi trường, đăng ký không đổi model đang chạy | — | ACCEPTED, ghi rõ trên giao diện; bảng "đang chạy theo nhật ký" cho thấy model nào chưa được duyệt |
| AD-09 | Phản hồi của sinh viên về điểm match (TC-JB-11) | — | ADDED: khối "Phản hồi của sinh viên" ở `/admin/ai-ops` |
