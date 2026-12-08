# 03 — Architecture Audit (Phase 3)

Kết luận: kiến trúc thực tế là **modular monolith (Core NestJS) + một AI Service tách riêng (FastAPI), giao tiếp đồng bộ
HTTP nội bộ và bất đồng bộ qua RabbitMQ với transactional outbox, dùng chung một MySQL có ranh giới sở hữu bằng view**.
Đây **không phải microservices**: hai service dùng chung một cơ sở dữ liệu, Core vẫn là một khối triển khai. [Chắc chắn —
`docker-compose.yml`, `backend/core/src/app.module.ts`, `docs/adr/0001-modular-monolith.md`, `0003-data-ownership-and-ai-read-contract.md`]

Sơ đồ AS-IS: `diagrams/01_AS-IS_container.mmd`, `02_…cv-upload-sequence`, `03_…matching-sequence`, `04_…deployment`.

## 1. Thành phần và trách nhiệm

| Thành phần | Công nghệ (phiên bản khai báo) | Trách nhiệm | Bằng chứng |
|---|---|---|---|
| Web | Next.js 14.2.7, React 18.3.1, React Query 5, Tailwind 3.4 | Giao diện 3 cổng; `/api/v1/*` được rewrite sang Core (một origin, không CORS) | `frontend/next.config.mjs`, `frontend/src/middleware.ts` (chỉ điều hướng theo vai trò) |
| Core | NestJS 10.4, TypeORM 0.3, mysql2, amqplib, AWS S3 SDK v3, bcryptjs | Toàn bộ nghiệp vụ, xác thực, phân quyền, 18 module, ~167 route | `backend/core/src/modules/*`, `app.module.ts` (`APP_GUARD` = `AuthGuard`) |
| AI Service | FastAPI 0.112, aiomysql, aio-pika, redis 5, pdfplumber, python-docx, rapidfuzz, httpx | Đọc CV, OCR, che PII, OKF, gợi ý việc, LLM (trợ lý, câu hỏi, kế hoạch học) | `backend/ai/app`, `backend/ai/okf` |
| MySQL 8.4 | — | Dữ liệu nghiệp vụ; AI đọc qua view `v_ai_*` | migrations 0001–0039 |
| MinIO | `pgsty/silo:latest` (tag không cố định) | File CV, private, URL ký 300 s | `storage.service.ts:56` |
| RabbitMQ 3.13 | — | Sự kiện bất đồng bộ, hàng retry có trễ, hàng `.dlq` | `messaging.service.ts:66-69`, `ai/app/consumers/runner.py:59-64` |
| Redis 7 | — | Cache match và highlights **chỉ trong AI** (Core không kết nối Redis) | `ai/app/adapters/cache.py`; không có client Redis trong `backend/core/src` |
| Ollama (host) | qwen2.5:1.5b | Lớp che PII thứ hai (tên, địa chỉ), chạy local | `ai/app/core/pii.py`, `config.py:33-44` |
| Gemini API | `gemini-3.5-flash-lite` + fallback `gemini-3.6-flash`, `gemini-2.5-flash` | LLM cho trợ lý, bộ câu hỏi, kế hoạch học; tóm tắt CV chỉ khi được phép | `config.py:24-26`, `adapters/llm_gateway.py` |
| OpenSearch 2.15 | profile `search` | **Không có mã nào dùng**; không chạy mặc định | `docker-compose.yml:48-57`; grep không thấy trong code |

## 2. Pattern: thực tế vs tài liệu

| Pattern | Trạng thái | Bằng chứng |
|---|---|---|
| Modular monolith | Đã triển khai | 18 module Nest, một process |
| Phân lớp controller → service → repository/entity | Đã triển khai | mỗi module |
| Dependency Injection | Đã triển khai | Nest providers; AI dùng adapter |
| Repository | Một phần: TypeORM Repository + nhiều truy vấn SQL thô trong service | vd. `admin-ai-ops.service.ts`, `match-feedback.service.ts` |
| Transactional Outbox | Đã triển khai | `enqueueEvent(em,…)` trong transaction, relay `@Interval(2000)` `messaging.service.ts:97` |
| Event-driven (một phần luồng) | Đã triển khai | `cv.uploaded`, `cv.parsed`, `job.published/updated/closed`, `*-generated` |
| Retry + Dead Letter Queue | Đã triển khai | hàng retry có TTL + `.dlq` ở cả Core và AI; `/admin/queues` hiển thị `dead` |
| Idempotency consumer | Một phần | bỏ qua parse lại file trùng cùng PARSER_VERSION (`handlers.py:114`); upsert `match_results`; chưa có bảng processed-message chung |
| Cache-aside | Đã triển khai (AI) | `matching.py` get → miss → tính → set |
| Adapter (OKF, LLM) | Đã triển khai | `adapters/okf/adapter.py`, `llm_gateway.py` (ADR-0004) |
| Fallback model LLM | Đã triển khai | 429/503 → model kế tiếp (`llm_gateway.py:55-70`) |
| Circuit breaker | **Không có** | không tìm thấy |
| Fail-closed khi che PII lỗi | Đã triển khai | `PiiMaskingUnavailable` → không gửi LLM (`pii.py`) |

## 3. Tài liệu kiến trúc vs code (cần cập nhật)

| Thành phần | Tài liệu mô tả | Code hiện tại | Khác biệt | Cần cập nhật |
|---|---|---|---|---|
| Triển khai | `docs/ARCHITECTURE.md:23` Web → Vercel; Core/AI/RabbitMQ → Railway (Word v1.4 đã ghi là "planned") | Chỉ có Docker Compose trên một máy dev | `ARCHITECTURE.md` trong repo chưa ghi "dự kiến" | Có (Markdown) |
| Match cache | `ARCHITECTURE.md:267` "Core → Redis" | Core không dùng Redis; cache ở AI (`ARCHITECTURE.md:291` cũng nói vậy) | Mâu thuẫn trong cùng tài liệu | Có |
| Tìm kiếm | ADR-03 "OpenSearch tùy chọn" | Chỉ MySQL FULLTEXT ngram (`0001:157`); OpenSearch trong compose nhưng không có code | Thành phần thừa | Ghi rõ "không dùng" hoặc bỏ khỏi sơ đồ |
| PII 2 lớp (Ollama) | Có trong ADR/Business rules | Đúng | — | Sơ đồ slide phải có Ollama |
| Phân quyền | — | `AuthGuard` toàn cục + `@Roles`; kiểm tra quyền theo dữ liệu nằm trong service | — | — |
| Word "Architecture Design" | Có: `05_C1SE.100_SCIP_Architecture.docx` v1.4 (01-12-2026, "aligned with the code of 28-Nov-2026") | xem §3b | — | Có (v1.5) |

### 3b. Đối chiếu `05_C1SE.100_SCIP_Architecture.docx` v1.4 với code ngày 2026-12-06

Tài liệu v1.4 đã ghi đúng nhiều điểm: Vercel/Railway là **dự kiến**, hiện chạy Docker Compose; ADR-02 modular monolith +
AI FastAPI; ADR-03 MySQL FULLTEXT, OpenSearch tuỳ chọn; ADR-10 MySQL thay PostgreSQL; sơ đồ v1.0 có lifeline API Gateway /
OpenSearch / PostgreSQL được ghi chú "đọc là …". Phần lệch so với code hiện tại:

| Mục trong tài liệu | Tài liệu ghi | Code hiện tại | Cần sửa ở v1.5 |
|---|---|---|---|
| Phiên bản OKF (dòng ~141, 369, 679, ADR-07, ADR-16, mục thành phần) | okf-2.0.0 | okf-2.1.0 (kinh nghiệm liên quan, chứng chỉ trong câu phủ định) | Có |
| Schema (dòng ~443, 523, 763, ADR-10) | migrations 0001–0034, 55 bảng | 0001–0039, 60 bảng (+`cv_confirmed_data`, `student_gap_answers`, `company_members`, `job_drafts`, `ai_model_registry`) | Có |
| Ghi chú sơ đồ chưa làm (dòng ~215) | Hình 13 (sửa tay dữ liệu CV), 17 (AI model registry), 25 (gợi ý việc) "chưa làm" | Đã làm: `/student/profile/cv-review` (0035), danh mục model AI (0039, dạng danh mục quản trị), `GET /match/recommended` | Có — đổi trạng thái các hình này |
| Redis (dòng ~764) | cache Match Score **và bộ đếm giới hạn tần suất** | Bộ đếm chống dò mật khẩu nằm trong RAM của Core (`login-throttle.ts`), không ở Redis | Có |
| Tính năng sau 28-11 | không có | nhiều HR / công ty (0038), nguyện vọng lương–cấp bậc–hình thức, phản hồi điểm, nháp tin trên server, việc đã lưu, thẻ việc phù hợp CV | Có |
| QA mục tiêu Match (dòng ~141) | cache hit < 500 ms; tính mới p95 ≤ 5 s | Nhật ký 30 ngày: MATCH cache hit p95 183 ms, tính mới p95 319 ms (trong AI); `/match` qua API p50 29 ms | Ghi số đo kèm nguồn (E-15, E-16) |
| Metadata file | tên trong tài liệu `SCIP_Architecture_ver1.3.docx`, bảng sửa đổi tới 1.4 | — | Đồng bộ tên file / số phiên bản |

## 4. Quyết định kiến trúc & trade-off

| Quyết định | Vấn đề | Lựa chọn | Thay thế | Ưu | Nhược / failure | Mức phù hợp đồ án |
|---|---|---|---|---|---|---|
| Tách AI Service | Thư viện đọc PDF/OCR/LLM tốt nhất ở Python; tác vụ nặng không được làm chậm API | FastAPI riêng, gọi nội bộ + queue | Gọi Python từ Node; một service Python cho tất cả | Cô lập lỗi AI; nghiệp vụ vẫn chạy khi AI chết (đăng nhập, tin, đơn) | Thêm một service, hợp đồng dữ liệu qua view; AI chết → không có điểm/gợi ý, CV nằm hàng đợi | Phù hợp |
| RabbitMQ + outbox | Đọc CV mất vài giây đến hàng chục giây; không được mất sự kiện khi DB commit | Outbox trong cùng transaction + relay 2 s | Gọi HTTP trực tiếp; Redis queue | Không mất sự kiện; retry + DLQ | Trễ tối đa ~2 s; relay chạy trong Core (Core chết → sự kiện chờ) | Phù hợp |
| Một MySQL dùng chung, AI đọc qua view | Hai service cần cùng dữ liệu tin/kỹ năng | View có phiên bản (0019) | DB riêng + đồng bộ | Đơn giản, nhất quán | Ràng buộc schema giữa hai service; AI vẫn ghi vài bảng | Phù hợp, phải nói rõ "không phải microservices" |
| MinIO cho file | Không lưu file trong DB | S3 API, URL ký | Lưu ổ đĩa | Tách file khỏi DB, URL hết hạn | Không giao dịch chung với DB (xem DB-Q7/Q8) | Phù hợp |
| Redis chỉ ở AI | Tính OKF cho 30 tin/lần | Cache-aside, khoá chứa phiên bản | Không cache | `GET /match` cache hit p50 11 ms (log) | Redis chết → chậm hơn, không lỗi (`cache.py` degrade) | Phù hợp |
| OKF thuần thay vì LLM chấm điểm | Cần điểm lặp lại, giải thích được | Hàm thuần, quy tắc có phiên bản | LLM chấm | Cùng input → cùng điểm; test được | Quy tắc thủ công, chưa có nhãn hiệu chỉnh | Phù hợp, là điểm mạnh khi bảo vệ |

## 5. Rủi ro kiến trúc (thực tế, không phải đề xuất làm đẹp)

| ID | Rủi ro | Bằng chứng | Mức |
|---|---|---|---|
| AR-01 | Relay outbox và consumer chạy trong cùng process Core: Core dừng → sự kiện tồn lại (không mất) | `messaging.service.ts:97` | Low |
| AR-02 | Image MinIO dùng tag `latest` → build lại có thể đổi phiên bản | `docker-compose.yml:59` | Low |
| AR-03 | Không có circuit breaker khi Gemini chậm: mỗi lượt chờ tới timeout 45 s rồi thử model kế | `llm_gateway.py:62` | Low (việc LLM chạy nền) |
| AR-04 | Cấu hình AI có giá trị mặc định chứa thông tin đăng nhập dev (`sscip:sscip`, `guest:guest`) | `ai/app/config.py:8,10` | Low (bị ghi đè bởi `.env` khi chạy Docker) |
| AR-05 | Thành phần thừa OpenSearch trong compose | `docker-compose.yml:48` | Low (gây hỏi khi bảo vệ) |
