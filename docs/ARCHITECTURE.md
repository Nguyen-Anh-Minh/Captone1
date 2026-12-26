# ARCHITECTURE.md — SSCIP

> Kiến trúc của 3 ứng dụng Web, Core và AI Service.
> Nguồn: SSCIP_Architecture v1.2 (ADR-01..10) + code thực tế.

## 1. System context
```mermaid
flowchart LR
  S[Student] & E[Employer/HR] & A[Admin] -->|HTTPS| WEB[Web - Next.js]
  WEB -->|REST /api/v1 + JWT| CORE[Core Service - NestJS]
  CORE --> DB[(MySQL 8.4)]
  AI --> R[(Redis - cache match/CV của AI)]
  CORE --> S3[(S3 / MinIO - private)]
  CORE -->|outbox relay| MQ[[RabbitMQ]]
  MQ --> AI[AI Service - FastAPI]
  CORE -->|internal HTTP: match| AI
  AI --> DB & R & S3
  AI -->|LLM Gateway Adapter| LLM[(LLM provider - TBD)]
  AI -->|OKF Adapter| OKF[(OKF matching core)]
  CORE --> G[Google OAuth/Calendar] & MAIL[E-mail]
```
- Chỉ Core public. AI và RabbitMQ chỉ trong private network (ADR-01, ADR-02).
- Deploy: Web → Vercel; Core, AI, RabbitMQ → Docker trên Railway; MySQL/Redis managed; S3 private + SSE.

## 2. Containers & quyền sở hữu dữ liệu
| Container | Trách nhiệm | Ghi DB |
|---|---|---|
| Web | UI 3 portal, routing theo role, gọi Core | — |
| Core | Business data, auth, guard, outbox, notification, schema (TypeORM migrations) | Mọi bảng nghiệp vụ |
| AI | Parse CV, PII masking, chuẩn hóa skill, embedding, Match Score, skill gap | Chỉ bảng AI: extraction results, cv skills, embeddings, `match_results`, AI logs, `cv_versions.parse_status` (ADR-05) |

Sự kiện (topic exchange, durable queue + DLQ, consumer idempotent — ADR-04):
`cv.uploaded`, `cv.parsed`, `job.published`, `job.updated`, `job.closed`, `application.status_changed`.

---

## 3. WEB — `frontend` (Next.js 14 App Router, feature-first)

Áp Bulletproof React lên App Router: thư mục `app/` của Next **chỉ là lớp routing/composition**, logic nằm ở `features/`.

### 3.1 Cây thư mục đích
```text
frontend/
├── middleware.ts                 # chặn route theo role (đọc cookie phiên), redirect /login
└── src/
    ├── app/                      # LỚP APP: routes + layouts + providers
    │   ├── layout.tsx            # root: <Providers>, font, globals.css
    │   ├── providers.tsx         # "use client": QueryClientProvider, AuthProvider
    │   ├── (public)/             # layout header công khai
    │   │   ├── page.tsx          # /
    │   │   └── jobs/{page.tsx, [id]/page.tsx}
    │   ├── (auth)/{login,register}/page.tsx
    │   ├── student/              # layout sidebar Student
    │   │   ├── layout.tsx
    │   │   ├── dashboard/ profile/ cvs/ jobs/ applications/ interviews/ roadmap/ notifications/
    │   ├── employer/             # layout sidebar Employer
    │   │   ├── layout.tsx
    │   │   ├── dashboard/ company/ jobs/ jobs/[id]/applicants/ interviews/ notifications/
    │   ├── admin/                # layout sidebar Admin
    │   │   ├── layout.tsx
    │   │   ├── dashboard/ users/ companies/ moderation/ ai-logs/
    │   ├── not-found.tsx  error.tsx  loading.tsx
    ├── features/                 # LỚP FEATURE (xem FEATURE_MAP.md)
    │   ├── auth/  profile/  skills/  cvs/  jobs/  bookmarks/  match/
    │   ├── applications/  applicants/  company/  employer-jobs/  interviews/
    │   ├── competency/  notifications/  admin-users/  admin-moderation/  admin-stats/  ai-logs/
    ├── components/               # SHARED UI generic
    │   ├── ui/        button, input, select, textarea, checkbox, dialog, drawer, tabs, data-table, pagination, badge
    │   ├── layout/    app-shell, sidebar, topbar, page-header
    │   └── feedback/  loading-skeleton, empty-state, error-state, status-badge, toast
    ├── lib/
    │   ├── api-client.ts   # fetch wrapper DUY NHẤT
    │   ├── query-client.ts
    │   └── auth/           # session (token storage), useSession, role helpers
    ├── config/  env.ts, nav.ts (menu theo role)
    ├── hooks/   use-debounce, use-pagination-params
    ├── types/   api.ts (Paginated<T>, ApiError), role.ts
    ├── utils/   format-date, format-salary, cn
    └── styles/globals.css
```

### 3.2 Cấu trúc một feature
```text
features/jobs/
├── api/
│   ├── keys.ts           # jobKeys.list(params), jobKeys.detail(id)
│   ├── get-jobs.ts       # hàm gọi api-client + hook useJobs()
│   └── get-job.ts
├── components/           # job-card, job-filters, job-detail-view
├── hooks/                # hook UI riêng (không phải server state)
├── types/index.ts        # Job, JobQuery — khớp DTO Core
└── utils/                # job-rules.ts: canApply(job), isExpired(job)
```
Chỉ tạo thư mục cần. Không `index.ts` barrel ở cấp feature nếu gây vòng import.

### 3.3 Hướng phụ thuộc
```text
components, lib, hooks, types, utils, config  →  features  →  app
```
- Shared không import `features/` hay `app/`.
- Feature không import nội bộ feature khác. Cần ghép (vd: trang job detail hiện MatchScore) → ghép ở `app/.../page.tsx`, truyền props.
- Cưỡng chế bằng ESLint `import/no-restricted-paths` (cần duyệt thêm devDependency).

### 3.4 Luồng dữ liệu & state
`page.tsx → feature component → useXxx() (React Query) → feature api fn → lib/api-client → Core /api/v1`
1. Derived → tính khi render.
2. Local UI → `useState` trong component.
3. URL state (filter, page, tab) → `useSearchParams`.
4. Server state → React Query (cache, invalidate sau mutation theo `keys.ts`).
5. Global client state → chỉ session/auth (Context). Không thêm Zustand/Redux.

### 3.5 api-client
- Base URL `NEXT_PUBLIC_API_URL`, gắn `Authorization: Bearer <access>`.
- 401 → gọi `POST /auth/refresh` một lần (khóa đơn để tránh refresh song song) → thử lại; thất bại → logout.
- Lỗi chuẩn hóa `ApiError { status, code, message }`. UI hiển thị `message` thân thiện.
- Không gọi `fetch` trực tiếp trong component.

### 3.6 Server vs Client Component
- Mặc định Server Component cho layout/trang tĩnh; `"use client"` ở lá có form/tương tác/React Query.
- Trang public `/jobs` có thể SSR/prefetch; portal đăng nhập render client (token ở client).
- Mọi màn dữ liệu có đủ 3 trạng thái: loading / empty / error.

### 3.7 Bảo vệ route
- `middleware.ts`: chưa đăng nhập → `/login?next=`; sai role → trang role của mình.
- Layout từng portal kiểm tra lại session. Backend vẫn là nơi quyết định quyền.

---

## 4. CORE — `backend/core` (NestJS modular monolith)

### 4.1 Cây thư mục đích
```text
backend/core/src/
├── main.ts                     # global prefix /api/v1, ValidationPipe, CORS, filter
├── app.module.ts
├── config/                     # configuration.ts + validate env
├── common/
│   ├── auth/                   # JwtAuthGuard, RolesGuard, @Public, @Roles, @CurrentUser
│   ├── filters/                # AllExceptionsFilter -> { code, message }
│   ├── interceptors/           # logging + correlation id
│   ├── pagination/             # PageQueryDto, Paginated<T>
│   └── utils/
├── infrastructure/
│   ├── database/               # TypeORM DataSource (mysql2), transaction helper
│   ├── messaging/              # outbox.entity, enqueueEvent(em,...), outbox-relay (cron), rabbitmq.publisher
│   ├── storage/                # StoragePort + S3StorageAdapter (signed URL 5')
│   └── ai-client/              # AiClientPort + HttpAiClient
├── migrations/                 # 0001-..., nguồn chuẩn của schema
└── modules/
    ├── auth/  users/  profile/  skills/  cvs/  companies/  jobs/
    ├── applications/  match/  interviews/  competency/  assistant/  talent/
    ├── notifications/  moderation/  admin/
```

### 4.2 Cấu trúc một module
```text
modules/applications/
├── applications.module.ts
├── applications.controller.ts      # chỉ HTTP: route, guard, DTO → service
├── applications.service.ts         # use case + transaction + outbox
├── dto/  apply.dto.ts, change-status.dto.ts, application-query.dto.ts
├── entities/ application.entity.ts, application-status-history.entity.ts
├── domain/ status-machine.ts       # thuần TS, không import Nest/TypeORM
└── applications.service.spec.ts, domain/status-machine.spec.ts
```
Quy tắc:
- Controller không có logic nghiệp vụ, không gọi repository.
- Service dùng repository của **chính module**. Cần dữ liệu module khác → inject service được `exports` của module đó.
- Ghi nghiệp vụ + `enqueueEvent` trong **cùng transaction**.
- Hạ tầng (S3, Redis, AI, RabbitMQ) inject qua port/token để test được bằng mock.
- Entity nằm trong module sở hữu; bỏ dần `src/entities/index.ts` gộp.
- SQL viết cho MySQL 8: không `ILIKE`, `::int`, `interval '7 days'`, `NULLS LAST`, `RETURNING`. Tìm job dùng FULLTEXT ngram (`MATCH ... AGAINST`). Chỉ mục được dựng lại ở migration 0045 với `innodb_ft_enable_stopword = OFF`, vì từ dừng "a" làm mất kết quả cho "Java", "data".

### 4.2b Module lớn: tổ chức theo feature (ADR-11)
Module có nhiều nhóm chức năng (hiện chỉ `competency`) chia **thư mục con theo feature** nhưng vẫn là **một NestJS module duy nhất** (`competency.module.ts` giữ nguyên provider/controller/imports/exports). Không tạo module Nest hay service triển khai riêng cho từng feature. Entity và `domain/` dùng chung nên giữ ở cấp module (entity được `data-source.ts` import theo đường dẫn tường minh).
```text
modules/competency/
├── competency.module.ts            # module duy nhất, đăng ký mọi provider/controller
├── roadmap/                        # lộ trình, kế hoạch học, tiến độ học (/students/me/roadmap)
│   ├── competency.controller.ts  competency.service.ts  competency.service.spec.ts
│   └── dto/roadmap.dto.ts
├── assessments/                    # bài đánh giá kỹ năng (/students/me)
│   ├── assessment.controller.ts  assessment.service.ts  assessment.service.spec.ts
│   └── dto/assessment.dto.ts
├── question-bank/                  # admin duyệt bộ câu AI (/admin/assessment-banks)
│   └── bank-review.controller.ts  bank-review.service.ts
├── ai-processing/                  # hàng việc AI nền + nhận kết quả từ RabbitMQ
│   └── ai-jobs.service.ts  ai-results.consumer.ts
├── cv-scope/                       # phạm vi kỹ năng của CV hiện tại
│   └── cv-scope.service.ts
├── domain/                         # logic thuần dùng chung các feature (skill-level, scoring, roadmap-plan, skill-gap, ai-job-policy)
└── entities/                       # ai-job, assessment, learning
```
Quy tắc: feature trong cùng module gọi nhau qua service (đã inject), không với tay vào file nội bộ feature khác ngoài service/domain/entity; module khác chỉ dùng service được `exports`.

### 4.3 Bounded context → module
| Module | Bảng chính | Ghi chú |
|---|---|---|
| auth | users, refresh_tokens | register/login/refresh/logout/me, email verify (TODO) |
| users | users, roles | hồ sơ tài khoản dùng chung |
| profile | student_profiles, student_skills | consent AI lưu `ai_consent_at` |
| skills | skills (+ aliases) | catalog |
| cvs | cvs, cv_versions | upload 202 + `cv.uploaded` |
| companies | companies, members | OWNER/RECRUITER, xác minh |
| jobs | job_postings, job_skills, bookmarks | search FULLTEXT, auto-close theo `expires_at` |
| applications | applications, application_status_history | status machine, optimistic update |
| match | (đọc `match_results` của AI, ngoại lệ ghi ở ADR-0003) | facade gọi AI (match, gợi ý việc); cache Redis nằm ở AI (ADR-06) |
| interviews | interviews | Google Calendar (TODO) |
| competency | skill_rubrics, skill_competencies, assessment_questions, skill_assessment_attempts/answers, learning_progress, skill_learning_plans, ai_jobs | roadmap, đánh giá kỹ năng, duyệt bộ câu AI, việc AI nền (xem §4.2b) |
| assistant | assistant_conversations, assistant_messages | chat trợ lý AI, gọi AI Service qua ai-client |
| talent | talent_invitations | NTD tìm ứng viên ẩn danh theo OKF, mời; SV nhận/từ chối; phân tích JD |
| notifications | notifications | consumer sự kiện → thông báo |
| moderation | moderation_records | duyệt job/công ty |
| admin | — (đọc tổng hợp) | users, stats, ai-logs; dùng service module khác |

---

## 5. AI — `backend/ai` (FastAPI)

### 5.1 Cây thư mục đích
```text
backend/ai/app/
├── main.py                 # tạo app, include routers, lifespan (db pool, mq, redis)
├── config.py               # pydantic-settings
├── api/
│   ├── deps.py             # internal token check, DI
│   └── routes/match.py, health.py
├── consumers/
│   └── cv_uploaded.py      # idempotent theo cv_version_id, lỗi → DLQ
├── services/
│   ├── cv_parser.py        # pdfplumber / python-docx → text → sections
│   ├── skill_normalizer.py # rapidfuzz + alias
│   ├── matching.py         # cache → OKF → persist
│   └── skill_gap.py
├── adapters/
│   ├── okf/ contract.py (Protocol), stub.py (STUB-NOT-OKF), http.py
│   ├── llm_gateway/ gateway.py (PII strip, prompt version, schema validate, usage log)
│   ├── storage.py  cache.py  publisher.py
├── repositories/           # aiomysql, chỉ bảng AI (ADR-05)
├── schemas/                # Pydantic in/out
└── core/ pii.py, logging.py, errors.py
tests/ unit/ (services, pii, okf stub), integration/
```
Quy tắc: route/consumer mỏng → service → adapter/repository. Service nhận dependency qua tham số/constructor (dễ test). Không log nội dung CV.

Hiện trạng code (2026-11-24): các lớp trên đã có đủ. `api/routes` gồm `assessment, assistant, cv, employer, health, learning_plan, match`; `consumers/` gồm `handlers, retry, runner`; `adapters/` gồm `bus, cache, llm_gateway, storage, okf/{adapter,contract,stub}`; `tools/export_okf_pairs.py`. Engine OKF nằm ở **`backend/ai/okf/`** (`engine.py`, bộ đo `eval/`), được `adapters/okf/adapter.py` gọi; kiến trúc OKF giữ nguyên.

---

## 6. Luồng runtime chính
### Upload CV
```mermaid
sequenceDiagram
  Web->>Core: POST /cvs/{id}/versions (multipart)
  Core->>Core: check consent (428), size ≤10MB (413), PDF/DOCX/JPG/PNG magic (415)
  Core->>S3: put object
  Core->>MySQL: TX: insert cv_version(UPLOADED) + outbox cv.uploaded
  Core-->>Web: 202
  Relay->>RabbitMQ: publish cv.uploaded
  RabbitMQ->>AI: consume
  AI->>S3: get · parse · mask PII · normalize skills
  AI->>MySQL: parse_status=PARSED|FAILED, skills
  AI->>RabbitMQ: cv.parsed
  RabbitMQ->>Core: notify student
```
### Match Score
`GET /match?cvVersionId&jobId` → Core → Redis (key cv version + job + revision + model) → miss → AI `/internal/match` → OKF Adapter → lưu `match_results` + Redis → trả `displayScore` + breakdown.

## 7. Cross-cutting
- Auth: JWT access ngắn hạn + refresh token xoay vòng (bảng `refresh_tokens`), bcrypt.
- Lỗi: `{ code, message }` thống nhất ở Core; Web map sang thông báo.
- Log: structured + correlation id; Sentry. Không log token, mật khẩu, nội dung CV.
- Bảo mật: CORS whitelist, rate limit, ownership check, signed URL 5 phút (ADR-08), PII masking (ADR-09).

## 8. ADR
| ADR | Quyết định |
|---|---|
| 01 | Không API gateway riêng; HTTP layer của Core là cổng |
| 02 | Core modular monolith; AI là service riêng (FastAPI) |
| 03 | Tìm job: MySQL FULLTEXT ngram (tìm theo cụm từ, tiêu đề khớp xếp trước); không dùng OpenSearch |
| 04 | Transactional outbox → RabbitMQ topic, durable + DLQ, consumer idempotent |
| 05 | Schema do TypeORM migrations sở hữu; AI chỉ ghi bảng AI |
| 06 | Match cache theo (cv version, job, job revision, model version) |
| 07 | (xem tài liệu v1.2) |
| 08 | CV private, signed URL 5 phút |
| 09 | Tuân thủ Luật 91/2025/QH15: consent, tối thiểu hóa, xóa theo yêu cầu |
| 10 | MySQL 8 InnoDB utf8mb4_0900_ai_ci, embedding JSON, DATETIME(3) UTC |
| 11 | Giữ modular monolith; module lớn (`competency`) tổ chức thư mục theo feature bên trong một NestJS module. Context: `competency` gom roadmap, đánh giá, duyệt bộ câu, việc AI nền. Alternatives: tách module Nest riêng (đổi DI/exports), tách service (trái ADR-02). Hệ quả: chỉ đổi vị trí file + đường dẫn import, không đổi API/DB/AI. Rủi ro: import chéo feature — kiểm soát bằng quy tắc §4.2b. Phạm vi: chỉ `competency` (2026-11-24) |

## Cập nhật 2026-11-24
- Core không dùng Redis; chỉ AI Service dùng Redis làm cache.
- AI đọc dữ liệu Core chỉ qua view `v_ai_*` (migration 0018, ADR-0003); test `backend/ai/tests/test_read_contract.py` chặn truy vấn thẳng bảng Core.
- Correlation id (`x-request-id`/`traceId`), security headers, chống dò mật khẩu, `GET /admin/queues`: xem `docs/adr/0006`.
- Hướng triển khai Vercel/Railway ở §1 là kế hoạch, repo chưa có cấu hình triển khai.
