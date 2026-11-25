# Báo cáo audit — Smart Career & Internship Platform

Ngày: 2026-11-24 · Branch: `minh/architecture` (HEAD `656433c`) · Người audit: Claude (theo yêu cầu của nhóm)

## 0. Phạm vi, phương pháp và giới hạn

**Đã làm:** đọc mã nguồn, tài liệu, migration, compose, CI trực tiếp trên thư mục dự án; chạy `tsc --noEmit` cho Core và Frontend (PASS cả hai, 2026-11-24).

**Không làm được (BLOCKED / NOT VERIFIED):**
- Docker: môi trường audit không truy cập được Docker Engine trên Windows; Docker Desktop theo nhóm báo là không khởi động. → Không có số liệu runtime, không truy cập database, không đo hiệu năng.
- `jest` của Core: chạy quá 3 phút trong môi trường audit và bị ngắt → chưa có kết quả. PROJECT_MEMO ghi nhóm đã chạy 28 suite / 170 test PASS ngày 2026-11-24 trước các thay đổi chưa commit (xem §0.1) — **chưa tái xác minh**.
- `pytest` của AI: máy chưa cài thư viện Python của AI → chưa chạy.
- `npm run build` Frontend, e2e, migration CI: chưa chạy.

**Quy ước:** *[Đã xác minh]* = thấy trực tiếp trong mã/kết quả lệnh; *[Rủi ro suy ra]* = suy luận từ mã, chưa tái hiện; *NOT VERIFIED* = chưa kiểm được.

### 0.1 Trạng thái Git

- 30 file thay đổi/chưa theo dõi, **chưa commit**, tất cả từ phiên làm việc 2026-11-24 (hoàn thiện kiến trúc + công cụ chấm nhãn OKF): migration `0018-ai-read-contract.ts`, `common/context/request-context.ts`, outbox SKIP LOCKED, cron GET_LOCK, `GET /admin/queues`, `docs/adr/`, `backend/ai/okf/eval/{label-tool.html, agreement.py, HUONG_DAN_CHAM.md}`, `app/tools/build_label_set.py`…
- Các thay đổi này đã qua `tsc` nhưng **chưa chạy Docker, chưa chạy test, chưa chạy CI** → coi là IMPLEMENTED BUT NOT VERIFIED.
- `.github/workflows/ci.yml:76` vẫn revert 8 migration trong khi đã có 18 → CI migration down/up sẽ không hoàn tác `0018`. *[Đã xác minh]*

## 1. Executive Summary

Dự án có nền kiến trúc tốt hơn mức thường gặp ở đồ án: modular monolith có ranh giới module, transactional outbox + retry + DLQ, OKF sau adapter, che PII trước khi gọi LLM, CI có migration up/down/up. Không thấy lỗi kiểu SQL injection, XSS bằng `dangerouslySetInnerHTML`, hay IDOR ở các luồng CV/match đã kiểm.

Điểm yếu chính, theo bằng chứng:
1. **Không có chống brute-force/rate limit** trên đăng nhập và API (không có throttler, không có đếm sai mật khẩu). *[Đã xác minh]*
2. **Chưa có bằng chứng chạy thật gần nhất**: Docker không lên, test Core/AI chưa tái chạy, 30 file chưa commit. *[Đã xác minh]*
3. **Chất lượng OKF chưa được đo trên nhãn thật**; chỉ có dữ liệu mẫu tự tạo. *[Đã xác minh]*
4. **Frontend không có test nào** (0 file `*.test.*`/`*.spec.*`). *[Đã xác minh]*
5. **Tài liệu ARCHITECTURE.md lệch code** ở Redis của Core. *[Đã xác minh]*

Kết luận sẵn sàng: **phù hợp demo đồ án sau khi chạy lại được Docker và CI xanh; chưa sẵn sàng triển khai công khai** (xem §15).

## 2. Tech stack thực tế (từ manifest)

| Phần | Phiên bản |
|---|---|
| Frontend | Next.js 14.2.7, React 18.3.1, TanStack Query ^5.105, Tailwind ^3.4.19, Recharts 2.15.4, TypeScript ^5.5 |
| Core | NestJS ^10.4, TypeORM ^0.3.20, mysql2 ^3.11, @nestjs/jwt ^10.2, bcryptjs ^2.4, amqplib ^0.10, class-validator ^0.14, Jest ^29.7 |
| AI | FastAPI 0.112.2, Pydantic 2.8.2, aiomysql 0.2.0, aio-pika 9.4.3, redis 5.0.8, boto3 1.35, pdfplumber 0.11.4, python-docx 1.1.2, rapidfuzz 3.9.6, pytest 8.3.2 |
| Hạ tầng | MySQL 8.4, Redis 7, RabbitMQ 3.13, MinIO (`pgsty/silo`), OpenSearch 2.15 (profile `search`, không dùng) |

## 3. Architecture Review

**Khớp tài liệu:**
- 16 module Core theo bounded context; `competency` tổ chức theo feature (ADR-11): `roadmap/ assessments/ question-bank/ ai-processing/ cv-scope/` + `domain/ entities/`, vẫn một `competency.module.ts`. *[Đã xác minh]*
- Frontend feature-first: không có import chéo giữa các feature (quét `features/*` không thấy `@/features/<khác>`). *[Đã xác minh]*
- Outbox + RabbitMQ + retry 30s/2m/10m + DLQ ở cả Core (`infrastructure/messaging`) và AI (`consumers/runner.py:57-62`). *[Đã xác minh]*

**Lệch tài liệu / vi phạm:**

| # | Vấn đề | Bằng chứng | Mức |
|---|---|---|---|
| A1 | ARCHITECTURE.md vẽ Core dùng Redis (`CORE --> R[(Redis)]` dòng 12, `cache/ RedisService` dòng 147, "cache Redis" dòng 208) nhưng Core không có code Redis; compose vẫn truyền `REDIS_URL` cho Core (`docker-compose.yml:67`) | grep `redis` trong `backend/core/src` chỉ thấy comment | Tài liệu |
| A2 | Core đọc bảng AI sở hữu `match_results` qua entity riêng (`modules/match/match.module.ts:9`, `match.service.ts:32-35`), trái tinh thần ADR-05 "Core đọc kết quả AI qua HTTP" | file nêu | Thấp (chỉ đọc) |
| A3 | AI đọc trực tiếp bảng Core ngoài luồng matching: từ điển `skills`, `cv_versions`/`cvs` khi parse (`cv_repository.py`) — luồng matching đã chuyển sang view `v_ai_*` trong thay đổi chưa commit | `repositories/*.py` | Trung bình |
| A4 | ARCHITECTURE.md ghi hướng triển khai Vercel/Railway (dòng 23) — không có cấu hình triển khai nào trong repo | không có file deploy | Tài liệu |

Không phát hiện vòng phụ thuộc module (PROJECT_MEMO ghi 0 vòng sau refactor; audit không chạy lại công cụ đếm vòng → NOT VERIFIED lần này).

## 4. Frontend Review

| # | Phát hiện | Bằng chứng | Loại |
|---|---|---|---|
| F1 | Hai bộ component trùng tên: `components/ui/{badge,button,card,field}` và `components/sc/{badge,button,card,field}`; cả hai đang được dùng (badge 7/12 file, button 14/19, card 4/23, field 6/9) | quét import | Nợ kỹ thuật, UI không đồng nhất *[Đã xác minh dùng song song]* |
| F2 | Không có test nào cho Frontend | 0 file test | *[Đã xác minh]* |
| F3 | Token (access + refresh) lưu `localStorage` (`lib/auth/session.ts:16,25`) → nếu có XSS, token bị lấy | file nêu | *[Rủi ro suy ra]*; giảm nhẹ: không có `dangerouslySetInnerHTML` |
| F4 | Bảo vệ route bằng cookie vai trò không ký (`middleware.ts`, `session.ts:26`) — chỉ là UX; Core vẫn kiểm quyền (ghi rõ trong comment) | file nêu | Chấp nhận được |
| F5 | CI cài FE bằng `npm install` thay vì `npm ci` (`ci.yml:42`) → build không tái lập | file nêu | Thấp |

Chưa kiểm: responsive, accessibility, bundle size, loading/empty/error ở từng màn (cần chạy app) → NOT VERIFIED.

## 5. Core Backend Review

| # | Phát hiện | Bằng chứng | Loại |
|---|---|---|---|
| B1 | Không rate limit / chống brute-force: không có `@nestjs/throttler`, không đếm đăng nhập sai | `auth.service.ts:65-76`, `auth.controller.ts:17`; grep throttl/helmet = 0 | Bảo mật *[Đã xác minh thiếu]* |
| B2 | Không có security headers (helmet hoặc tương đương) | `configure-app.ts` chỉ có CORS, prefix, filter, pipe | Bảo mật *[Đã xác minh thiếu]* |
| B3 | N+1 trong talent: mỗi ứng viên được lộ danh tính gọi `findSummary` riêng (`talent.service.ts:55`); mỗi lời mời gọi `findPublicSummary` riêng (`talent.service.ts:85`) | file nêu | Hiệu năng, nhỏ ở quy mô hiện tại |
| B4 | Talent search chấm tuần tự tối đa 300 CV trong một request HTTP (timeout 30s) | `routes/employer.py` vòng `for c in req.candidates`, `talent.service.ts` TALENT_TIMEOUT_MS | *[Rủi ro suy ra]* |
| B5 | Không có tài liệu API (Swagger/OpenAPI) | không có `@nestjs/swagger` | Thiếu |

**Làm tốt:** ValidationPipe `whitelist + forbidNonWhitelisted` (`configure-app.ts:11`); lỗi thống nhất `{code,message}`, 5xx không lộ chi tiết (`all-exceptions.filter.ts`); refresh token xoay vòng và lưu hash (`auth.service.ts` refresh/issueTokens); đăng nhập không lộ email tồn tại; kiểm quyền sở hữu CV (`cvs.service.ts:144-148`) và match (`match.service.ts:21-23`); upload kiểm magic bytes + ZIP DOCX, giới hạn 5 MB ở cả interceptor (`cvs.controller.ts:32`) và service, storage key không lấy từ tên file (`cvs.service.ts:168`).

Không kết luận service nào "quá lớn": `assessment.service.ts` 345 dòng, `applications.service.ts` 177 dòng — chưa thấy trộn trách nhiệm cụ thể.

## 6. Database Review

- Schema chỉ qua migration (18 file, 0001→0018); CI chạy up/down/up (nhưng revert thiếu 1 — §0.1). *[Đã xác minh]*
- Mỗi sinh viên chỉ có **một CV đang dùng** (`cvs.service.ts:117-119`, ConflictException) — quy tắc nghiệp vụ cần ghi trong BUSINESS_RULES nếu chưa có.
- Index, FK, orphan, trùng lặp, slow query, số bản ghi: **NOT VERIFIED** (không truy cập DB).
- Backup: không có script/hướng dẫn backup MySQL/MinIO trong repo; dữ liệu nằm trong volume `mysqldata`, `miniodata` → reset máy/Docker là mất (đã xảy ra). *[Đã xác minh thiếu]*
- Retention CV 90 ngày có cron + log truy cập CV. *[Đã xác minh có mã]*

## 7. Data Quality Review

- Tin tuyển dụng: 22 tiêu đề trong seed `0006-demo-data.ts` (dữ liệu mẫu, chỉ nạp khi `NODE_ENV=development`). Số tin thật: NOT VERIFIED.
- `docker-compose.yml:65` gán cứng `NODE_ENV: development` cho Core → mọi môi trường chạy bằng compose đều nạp dữ liệu demo và tài khoản mẫu có mật khẩu công khai trong README. *[Đã xác minh]*
- Skill taxonomy: seed `0002`, `0009`, ontology 136 quan hệ (`0016`). Độ phủ thực tế: NOT VERIFIED.
- Không có nguồn dữ liệu tuyển dụng thật (không có crawler/import). Matching chạy trên tin do HR nhập.

## 8. AI and OKF Review

| Câu hỏi | Trả lời | Bằng chứng |
|---|---|---|
| Chế độ chạy | OKF mặc định `python` (engine của nhóm); LLM chỉ bật khi có `LLM_PROVIDER`/`LLM_API_KEY` | `config.py:17,22`; `.env` của máy có `OKF_MODE=python` |
| Model | `.env.example:50` = `gemini-3.5-flash-lite`; mặc định trong code `config.py:24` = `gemini-3.8-flash` (khác nhau) | file nêu |
| Pipeline CV | upload → MinIO → `cv.uploaded` → parse rule-based (pdfplumber/docx) → `parsed_data` (+ bản che PII) + `cv_skills` → `cv.parsed` → tóm tắt LLM chạy nền | `consumers/handlers.py` |
| OCR | **Không có**; CV scan bị báo "too little text" | `cv_parser.py:65` |
| Gửi PII ra ngoài | Chỉ bản che (`masked`), bỏ header/personal/references; tắt được bằng `LLM_ALLOW_CV_CONTENT=false` | `core/pii.py`, `config.py:28` |
| Prompt injection | Có phân tách dữ liệu bằng thẻ `<cv>` và chỉ dẫn "dữ liệu, không phải chỉ dẫn"; đầu ra kiểm schema | `llm_gateway.py:262,355,435` |
| Retry/timeout/idempotency | Có (retry 3 mức, DLQ, claim parse, upsert match) | `runner.py`, `cv_repository.claim_for_parsing` |
| Giải thích matching | Có `factors`, `confidence`, lý do khớp/thiếu | `okf/engine.py` |
| Benchmark | Chỉ mẫu tự tạo 8 cặp; công cụ chấm nhãn đã có (chưa commit) | `okf/eval/sample/README.md` |
| Chi phí | Ghi `tokens_in/out`, `cost_usd` vào `ai_activity_logs` | `llm_gateway.py:142,309` |

Metric đề xuất (chưa có số đo nào): Spearman + precision@K/recall@K cho ranking OKF trên nhãn; precision/recall/F1 trích kỹ năng (cần bộ CV gán nhãn kỹ năng); tỉ lệ rò PII (quét đầu ra LLM tìm email/SĐT/tên); hallucination rate (kỹ năng/kinh nghiệm trong highlights không có trong CV); p50/p95 latency, success rate, chi phí từ `ai_activity_logs` (đã có trang admin). **Không có số liệu benchmark nào được báo cáo trong audit này.**

## 9. Security Review

| # | Rủi ro | File:dòng | Trạng thái |
|---|---|---|---|
| S1 | Brute-force đăng nhập, không rate limit | `auth.service.ts:65`, `auth.controller.ts:17` | Đã xác minh thiếu biện pháp |
| S2 | Thiếu security headers | `configure-app.ts` | Đã xác minh thiếu |
| S3 | Token trong localStorage | `frontend/src/lib/auth/session.ts:16,25` | Rủi ro suy ra |
| S4 | Mật khẩu mặc định trong compose (`root`, `sscip`, `guest/guest`, `minio12345`) và cổng DB/Redis/RabbitMQ/MinIO mở ra host | `docker-compose.yml:10,13,31-32,55` + ports | Đã xác minh; chấp nhận cho dev, rủi ro nếu triển khai bằng compose |
| S5 | Tài khoản demo có mật khẩu công khai luôn được nạp vì `NODE_ENV: development` cố định | `docker-compose.yml:65`, `0006-demo-data.ts` | Đã xác minh |
| S6 | bcrypt cost 10 | `auth.service.ts:48` | Chấp nhận được |
| S7 | Internal token tĩnh giữa Core và AI; RabbitMQ một user cho cả hai | `ai-client.service.ts`, compose | Rủi ro thấp trong mạng nội bộ |
| — | SQL injection: không thấy nội suy chuỗi trong `query(...)` ngoài migration; AI dùng tham số `%s` | quét mã | Không phát hiện |
| — | XSS: không có `dangerouslySetInnerHTML` | quét mã | Không phát hiện |
| — | IDOR: CV, version, match có kiểm sở hữu; talent dùng mã ẩn danh theo tin | `cvs.service.ts:144`, `match.service.ts:21`, `talent-policy.ts` | Không phát hiện ở luồng đã kiểm; các luồng khác NOT VERIFIED |
| — | Lỗ hổng dependency (`npm audit`, `pip-audit`) | — | NOT VERIFIED (không chạy công cụ gửi manifest ra ngoài) |

## 10. Performance Review

Không có số đo thực tế (Docker không chạy). Rủi ro suy ra từ mã: B3 (N+1 talent), B4 (talent tuần tự 300 CV); relay outbox 2 giây/50 dòng (`messaging.service.ts`) — trần ~25 sự kiện/giây, đủ quy mô đồ án. Index/slow query: NOT VERIFIED.

## 11. DevOps Review

| # | Phát hiện | Bằng chứng |
|---|---|---|
| D1 | Docker Desktop không khởi động trên máy nhóm | báo cáo của nhóm; audit không chẩn đoán được từ xa → BLOCKED |
| D2 | Chỉ mysql và rabbitmq có healthcheck; core/ai/minio/redis/web không có; core không `depends_on` minio/redis → core lên trước MinIO (lỗi upload 500 `ENOTFOUND minio` từng xảy ra) | `docker-compose.yml:18,34,74-76` |
| D3 | CI revert 8 trong khi có 18 migration (sau thay đổi chưa commit) | `ci.yml:76` |
| D4 | Không có backup/restore, staging, cấu hình production | không có file |
| D5 | CI không có test Frontend, không quét dependency | `ci.yml` |

## 12. Functional Review

Trạng thái chỉ dựa trên mã; **không chức năng nào được đánh VERIFIED** vì không chạy được hệ thống trong audit này (ảnh chụp màn hình của nhóm trong các phiên trước xác nhận một số luồng chạy ở thời điểm đó, nhưng chưa tái kiểm sau các thay đổi mới).

| Nhóm | Chức năng | Trạng thái |
|---|---|---|
| Student | Đăng ký/đăng nhập/xác thực email | IMPLEMENTED BUT NOT VERIFIED |
| | Hồ sơ, tự đồng bộ từ CV | IMPLEMENTED BUT NOT VERIFIED |
| | Upload CV + phân tích (PDF/DOCX có chữ) | IMPLEMENTED BUT NOT VERIFIED |
| | CV scan (ảnh) | NOT IMPLEMENTED (không OCR) |
| | Tìm việc, Match Score + lý do | IMPLEMENTED BUT NOT VERIFIED |
| | Gợi ý việc theo Match Score | PARTIALLY IMPLEMENTED: tìm việc chỉ sắp xếp `newest`/`salary` (`jobs/dto/job-query.dto.ts:15`), không có danh sách gợi ý theo điểm; trợ lý AI có gợi ý việc |
| | Đánh giá kỹ năng, lộ trình, kế hoạch học | IMPLEMENTED BUT NOT VERIFIED |
| | Ứng tuyển, phỏng vấn, lời mời | IMPLEMENTED BUT NOT VERIFIED |
| | Trợ lý AI | IMPLEMENTED BUT NOT VERIFIED (cần khoá Gemini) |
| Employer | Công ty, đăng tin, phân tích JD bằng AI | IMPLEMENTED BUT NOT VERIFIED |
| | Ứng viên theo tin, đổi trạng thái, phỏng vấn | IMPLEMENTED BUT NOT VERIFIED |
| | Tìm ứng viên ẩn danh, mời, so sánh | IMPLEMENTED BUT NOT VERIFIED |
| Admin | Người dùng, duyệt công ty, kiểm duyệt tin | IMPLEMENTED BUT NOT VERIFIED |
| | Duyệt bộ câu AI | IMPLEMENTED BUT NOT VERIFIED |
| | Theo dõi hệ thống (thống kê, AI logs, hàng đợi) | IMPLEMENTED BUT NOT VERIFIED (hàng đợi: chưa commit) |
| | Quản lý dữ liệu (import/export, backup) | NOT IMPLEMENTED |
| Hồ sơ năng lực công khai (trụ 4) | | NOT IMPLEMENTED |

## 13. Testing Results

| Kiểm tra | Kết quả |
|---|---|
| `tsc --noEmit` Core | PASS (2026-11-24, gồm thay đổi chưa commit) |
| `tsc --noEmit` Frontend | PASS (2026-11-24, gồm thay đổi chưa commit) |
| Core unit test (28 file spec) | NOT VERIFIED trong audit (bị ngắt do quá thời gian) |
| AI test (9 file, ~80 test) | NOT VERIFIED (thiếu thư viện) |
| Frontend test | Không có |
| e2e, migration CI, integration AI | NOT VERIFIED |

## 14. Quality Scorecard

Chỉ chấm tiêu chí có đủ bằng chứng từ mã. Phạm vi đã kiểm ≈ 45% (đọc mã + type check; không runtime, không DB, không test).

| Tiêu chí | Trọng số | Điểm | Căn cứ |
|---|---|---|---|
| Architecture | 10 | 8 | Ranh giới module, outbox, adapter, ADR; trừ A1–A3 |
| Code Quality | 10 | 7 | tsc sạch, validation, lỗi thống nhất; trừ trùng component F1, N+1 B3 |
| Frontend Quality | 10 | NOT VERIFIED | Cần chạy app (UI, responsive, a11y) |
| Backend Quality | 10 | 7 | Kiểm quyền, upload an toàn, transaction+outbox; trừ thiếu rate limit, Swagger |
| Database & Data | 15 | NOT VERIFIED | Không truy cập DB |
| AI & OKF | 15 | NOT VERIFIED | Kiến trúc tốt nhưng chất lượng chưa đo trên nhãn thật |
| Security | 10 | 5 | Tốt: IDOR/SQLi/XSS/PII; trừ S1, S2, S5 |
| Testing | 10 | NOT VERIFIED | Test có nhưng chưa tái chạy; FE 0 test |
| Performance | 5 | NOT VERIFIED | Không có số đo |
| DevOps | 5 | 2 | Có CI migration; thiếu healthcheck, backup, Docker không chạy |

**Tổng: không suy diễn.** 4/10 tiêu chí (chiếm 35/100 trọng số) có đủ bằng chứng, đạt 22/35 trên phần đó. Cần chạy được Docker + test + nhãn OKF trước khi có điểm tổng đáng tin.

## 15. Blockers và mức sẵn sàng

**Blockers:** (1) Docker Desktop không khởi động; (2) 30 file chưa commit, chưa qua CI; (3) chưa có nhãn OKF thật.

**Sẵn sàng:** demo đồ án — *có điều kiện* (Docker chạy, CI xanh, dữ liệu demo nạp lại). Triển khai công khai — **chưa**: thiếu rate limit, security headers, backup, cấu hình production, dữ liệu demo luôn được nạp.

## 16. Những phần không nên thay đổi

Outbox + retry/DLQ; ranh giới module và cấu trúc `competency` (ADR-11); OKF adapter + `OKF_MODE`; che PII trước LLM; signed URL 5 phút; state machine đơn ứng tuyển; cấu trúc feature-first Frontend; quy tắc migration chỉ thêm.
