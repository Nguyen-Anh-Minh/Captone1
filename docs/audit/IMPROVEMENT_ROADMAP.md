# Improvement Roadmap — Smart Career & Internship Platform

Đi kèm `PROJECT_AUDIT_REPORT.md` (2026-11-24). Mọi task chờ nhóm phê duyệt từng nhóm trước khi làm. Ưu tiên giải pháp nhỏ nhất, không thêm công nghệ mới trừ khi ghi rõ và được duyệt.

## 1. Danh sách task

### P0 — Critical

| ID | Module | Vấn đề & bằng chứng | Giải pháp | Effort | Phụ thuộc | Rủi ro | Acceptance criteria | Regression | Rollback |
|---|---|---|---|---|---|---|---|---|---|
| P0-1 | DevOps | Docker Desktop không khởi động → hệ thống không chạy được (BLOCKED) | Chẩn đoán an toàn trên máy: `wsl --status`, `wsl -l -v`, bật Virtualization trong BIOS/Task Manager, cài/cập nhật WSL2 (`wsl --update`), khởi động lại dịch vụ Docker. Không factory reset, không prune volume | 0,5–2 h | — | Thấp | `docker compose ps` đủ 7 container running | Đăng nhập 3 vai trò | Không thay đổi dữ liệu |
| P0-2 | Repo/CI | 30 file chưa commit; `ci.yml:76` revert 8 thay vì 9 | Sửa `ci.yml` thành 1..9; chạy lint/test/build cả 3 service trên máy; commit trên branch riêng, mở PR để CI chạy | 1–2 h | P0-1 | Trung bình (thay đổi chưa chạy thật) | CI xanh toàn bộ job, gồm migration up/down/up và integration AI | Toàn bộ test hiện có + smoke 3 vai trò | `git revert` commit; migration 0018 có `down` |

### P1 — High

| ID | Module | Vấn đề & bằng chứng | Giải pháp | Effort | Phụ thuộc | Rủi ro | Acceptance criteria | Regression | Rollback |
|---|---|---|---|---|---|---|---|---|---|
| P1-1 | AI/OKF | Chưa có nhãn thật (chỉ mẫu tự tạo, `okf/eval/sample/README.md`) | Làm theo `backend/ai/okf/eval/HUONG_DAN_CHAM.md`: 15 tài khoản SV × 1 CV, 60 cặp, chấm mù, người chấm thứ hai 20 cặp | 1–2 ngày (chủ yếu chấm) | P0-1 | Lệch do nhóm tự chấm — ghi rõ trong báo cáo | Có `labels.csv` 60 cặp, số đo `test` + đồng thuận 2 người | Không đổi mã | — |
| P1-2 | Core/auth | Không rate limit, không chống brute-force (`auth.service.ts:65`) | Phương án nhỏ không thêm thư viện: đếm đăng nhập sai theo email+IP trong bảng/cột mới, khoá tạm 15 phút sau 5 lần. Phương án thư viện: `@nestjs/throttler` (cần duyệt thêm dependency) | 0,5–1 ngày | P0-2 | Khoá nhầm người dùng | Lần sai thứ 6 trong 15 phút bị 429; đăng nhập đúng sau khi hết hạn OK | Auth spec + e2e đăng nhập | Tắt bằng biến môi trường |
| P1-3 | Core | Thiếu security headers (`configure-app.ts`) | Middleware tự viết đặt `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` (không cần helmet) | 1 h | P0-2 | Thấp | Header có trong mọi response | Smoke API | Bỏ middleware |
| P1-4 | DevOps | Thiếu healthcheck core/ai/minio/redis, core không chờ MinIO (`docker-compose.yml:74-76`) | Thêm healthcheck (`/api/v1/health`, `/health`, `mc ready`/HTTP MinIO, `redis-cli ping`), thêm `depends_on` minio/redis cho core/ai | 1–2 h | P0-1 | Thấp | `docker compose up` từ trạng thái trống không còn lỗi ENOTFOUND | Upload CV ngay sau khởi động | Revert compose |
| P1-5 | DevOps/Data | Không backup; dữ liệu mất khi reset Docker | Script PowerShell `scripts/backup.ps1`: `mysqldump` qua `docker compose exec` + copy bucket MinIO ra thư mục ngày; tài liệu restore | 0,5 ngày | P0-1 | Thấp | Backup + restore thử thành công trên DB trống | Đăng nhập + xem CV sau restore | Xoá script |
| P1-6 | Testing | Frontend 0 test | Thêm test cho hàm thuần (`utils/job-form.ts`, `features/*/utils`) bằng công cụ có sẵn nếu có; nếu cần Vitest/Jest cho FE → xin duyệt dependency | 1 ngày | P0-2 | Thấp | ≥ 1 test mỗi utils có logic, chạy trong CI | — | Bỏ job CI |
| P1-7 | Data/Security | `NODE_ENV: development` cố định trong compose (`docker-compose.yml:65`) → luôn nạp tài khoản demo | Đọc từ `.env` (`NODE_ENV: ${NODE_ENV:-development}`), ghi rõ trong README | 15 phút | — | Thấp | Đặt `NODE_ENV=production` thì 0006 không nạp | Khởi động sạch ở 2 chế độ | Revert 1 dòng |

### P2 — Medium

| ID | Module | Vấn đề & bằng chứng | Giải pháp | Effort | Acceptance criteria |
|---|---|---|---|---|---|
| P2-1 | Frontend | Hai bộ component trùng (`components/ui` vs `components/sc`, F1) | Chọn `sc` làm chuẩn (đang dùng nhiều hơn), chuyển dần từng màn khi chạm tới; không đổi giao diện hàng loạt | 1–2 ngày, rải dần | Không còn import `components/ui/{badge,button,card,field}` |
| P2-2 | Core/talent | N+1 (`talent.service.ts:55,85`) | `UsersService.findSummaries(ids)`, `JobsService.findPublicSummaries(ids)` một truy vấn | 2 h | Số truy vấn không tăng theo số ứng viên |
| P2-3 | AI/Core | Talent search chấm tuần tự ≤ 300 CV (B4) | Tính trước `match_results` theo sự kiện, trang chỉ đọc (kế hoạch đã nêu trong ADR-0005) | 1–2 ngày | Mở trang < 500 ms với 300 ứng viên đã có kết quả |
| P2-4 | AI | AI còn đọc trực tiếp `skills`, `cvs`, `cv_versions` của Core (A3) | View `v_ai_skill_dictionary`, `v_ai_cv_files` + test CI cấm tên bảng Core trong SQL của AI | 0,5 ngày | Test quét SQL xanh |
| P2-5 | Core | Không có tài liệu API | `@nestjs/swagger` (cần duyệt) hoặc bảng API trong FEATURE_MAP | 0,5–1 ngày | Mọi endpoint có mô tả |
| P2-6 | Jobs | Không có gợi ý việc theo Match Score (sort chỉ `newest`/`salary`) | Trang "Việc phù hợp" đọc `match_results` của SV (sau P2-3) | 1 ngày | SV thấy top 10 việc theo điểm |

### P3 — Low

| ID | Vấn đề | Giải pháp | Effort |
|---|---|---|---|
| P3-1 | ARCHITECTURE.md vẽ Core dùng Redis; compose truyền `REDIS_URL` cho Core (A1) | Sửa sơ đồ + bỏ biến khỏi core trong compose | 15 phút |
| P3-2 | `config.py:24` mặc định `gemini-3.8-flash` khác `.env.example:50` | Thống nhất một giá trị | 5 phút |
| P3-3 | ARCHITECTURE.md nhắc Vercel/Railway không có cấu hình (A4) | Ghi "kế hoạch" | 5 phút |
| P3-4 | CI FE dùng `npm install` (`ci.yml:42`) | `npm ci` | 5 phút |
| P3-5 | Core đọc `match_results` trực tiếp (A2) | Ghi ngoại lệ vào ADR-0003 hoặc chuyển qua AI HTTP | 15 phút (ghi ADR) |
| P3-6 | BUSINESS_RULES chưa ghi "mỗi SV một CV đang dùng" (nếu chưa có) | Bổ sung | 5 phút |

## 2. Thứ tự triển khai và phụ thuộc

```
P0-1 Docker ──► P0-2 commit + CI xanh ──► P1-2, P1-3, P1-6 ──► P2-2, P2-5
      │                                  
      ├──► P1-4 healthcheck, P1-5 backup, P1-7 NODE_ENV (độc lập, làm sớm)
      └──► P1-1 nhãn OKF (song song, tốn thời gian chấm) ──► báo cáo chất lượng
P2-3 tính trước match ──► P2-6 gợi ý việc
P3-* làm bất cứ lúc nào, gộp một PR tài liệu
```

## 3. Regression Testing Plan

Sau mỗi nhóm task: `npm run lint && npm test && npm run build` (core, frontend), `pytest` (ai), CI migration up/down/up, và kiểm tay 9 luồng: đăng ký+xác thực email · tải CV → hồ sơ đồng bộ · Match Score một tin · làm bài đánh giá · ứng tuyển → HR đổi trạng thái → đặt phỏng vấn · HR tìm ứng viên → mời → SV nhận · admin duyệt công ty/tin/bộ câu · admin xem hàng đợi · trợ lý AI (nếu có khoá).

## 4. Rollback Plan chung

Mỗi nhóm task một PR/commit riêng; rollback bằng `git revert`. Migration chỉ thêm, có `down`; trước khi chạy migration trên dữ liệu thật phải có backup (P1-5). Không dùng `docker compose down -v`.

## 5. Definition of Done

Đúng module sở hữu, không vi phạm hướng phụ thuộc · lint/test/build xanh trên CI · luồng regression liên quan kiểm tay đạt · không lộ dữ liệu nhạy cảm · tài liệu (`PROJECT_MEMO`, và `ARCHITECTURE`/`AGENTS` nếu đổi kiến trúc) cập nhật **sau khi** kiểm chứng.

## 6. Release Gates đề xuất

| Gate | Điều kiện |
|---|---|
| Demo nội bộ | P0-1, P0-2 xong; 9 luồng regression đạt |
| Bảo vệ đồ án | + P1-1 (có số đo OKF trên `test`), P1-4, P1-5, P1-7 |
| Triển khai công khai (ngoài phạm vi hiện tại) | + P1-2, P1-3, secrets riêng cho mọi dịch vụ, đóng cổng DB/Redis/RabbitMQ/MinIO, quét dependency |

## 7. Trạng thái thực hiện (2026-11-24, lượt 1)

Kiểm chứng đã chạy: `tsc --noEmit` Core và Frontend trên máy nhóm (PASS); Frontend `npm test` trên máy nhóm (6/6 PASS); Core 180/180 spec PASS và AI 103 test PASS chạy ngoài máy nhóm với framework giả lập (2 test AI còn lại cần `fastapi`/`rapidfuzz` thật, chưa chạy). **Chưa chạy:** Docker, e2e, migration CI, integration AI, `next build`.

| Task | Trạng thái | Ghi chú |
|---|---|---|
| P0-1 Docker | BLOCKED | Cần thao tác trên Windows (WSL/BIOS), xem hướng dẫn trong báo cáo cuối |
| P0-2 CI + commit | Một phần | `ci.yml` đề xuất ở `E:\Capstone1\cv-pipeline-ci\ci.yml` (revert 9, thêm `npm test` FE) — repo chặn sửa trực tiếp; commit chờ nhóm |
| P1-1 Nhãn OKF | Công cụ xong | Chờ chấm (HUONG_DAN_CHAM.md) |
| P1-2 Chống dò mật khẩu | Xong | `auth/domain/login-throttle.ts` (5 lần/email, 30 lần/IP, 15 phút, 429), không thêm thư viện; spec |
| P1-3 Security headers | Xong | `common/http/security-headers.ts`; spec |
| P1-4 Healthcheck | Xong | redis/core/ai healthcheck; core chờ minio; ai chờ redis; web chờ core healthy |
| P1-5 Backup | Xong | `scripts/backup.ps1`, `scripts/restore.ps1` — chưa chạy thử (cần Docker) |
| P1-6 Test Frontend | Xong (nền tảng) | `npm test` dùng `node:test` + `typescript` sẵn có; 2 file test |
| P1-7 NODE_ENV | Xong | `NODE_ENV: ${NODE_ENV:-development}` |
| P2-1 Gộp component ui/sc | Chưa làm | Đổi giao diện nhiều màn, cần duyệt riêng |
| P2-2 N+1 talent | Xong | `findSummaries`, `findPublicSummaries` |
| P2-3 Tính trước match | Chưa làm | Gợi ý việc dùng cache match hiện có; xem lại khi có dữ liệu lớn |
| P2-4 View cho AI | Xong | thêm `v_ai_skills`, `v_ai_skill_aliases`; `tests/test_read_contract.py` |
| P2-5 Tài liệu API | Chưa làm | Cần duyệt thêm `@nestjs/swagger` |
| P2-6 Gợi ý việc | Xong | AI `/internal/ai/recommend`, Core `GET /match/recommended`, FE "Việc phù hợp với bạn" ở `/jobs` |
| P3-1, P3-2, P3-3, P3-5 | Xong | ARCHITECTURE.md, `config.py`, ADR-0003 |
| P3-4 `npm ci` | Không làm | Giữ `npm install` để không làm hỏng CI nếu lock file lệch |
| P3-6 | Không cần | BUSINESS_RULES §2 đã có quy tắc một CV |

## 8. Lượt 2 (2026-11-24 21:24, chạy thật trên máy nhóm)
- Smoke test 27/27 PASS (`E:\Capstone1\_check\smoke.log`), gồm hồ sơ công khai bật → mở không đăng nhập → tắt → 404.
- Backup chạy thật: `backups\20261124-212413\db.sql` (≈ 910 KB) + dữ liệu MinIO.
- Kiểm tra DB chỉ đọc (`db.log`): 0 dữ liệu mồ côi ở 5 quan hệ; 0 tin mở thiếu kỹ năng; 0 tin quá hạn; 0 CV kẹt; outbox 69/69 SENT; 8 view `v_ai_*` có đủ; chỉ bảng `migrations` không có index phụ. Phát hiện: 1 tin nhập thử ("asd"/"zxc"/"zc"); 71/116 kỹ năng chưa xuất hiện trong CV hay tin nào.
- Migration đã chạy tới `PublicProfile1794000000020`; CI cần revert 11.
