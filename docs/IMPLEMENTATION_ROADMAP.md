# SMART CAREER & INTERNSHIP PLATFORM (SSCIP)
# IMPLEMENTATION ROADMAP & REQUIREMENT TRACEABILITY MATRIX

**Document Version:** 1.0  
**Date:** 2026-10-29  
**Role:** Senior Full-Stack Engineer, Software Architect, Database Engineer, DevOps Engineer & QA Automation Engineer  
**Baseline Proposal:** Smart Career & Internship Platform Proposal & Architecture v2.0  
**Target Environment:** Node.js 20/24 (NestJS 10, Next.js 14), Python 3.11/3.12 (FastAPI), MySQL 8.4, Redis 7, RabbitMQ 3.13, MinIO S3  

---

## 1. TỔNG QUAN TÌNH TRẠNG HIỆN TẠI (SYSTEM AUDIT SUMMARY)

### 1.1. Hiện trạng Source Code
- **Repository Structure:**
  - `backend/core`: NestJS 10 REST API + TypeORM. Hiện đang cấu hình PostgreSQL driver (`pg`), truy vấn chứa cú pháp PostgreSQL (`ILIKE`, `::int`, `interval '7 days'`, `NULLS LAST`). Đã có cấu trúc controller/service cơ bản cho auth, admin, applications, cvs, jobs, match, notifications, profile.
  - `backend/ai`: FastAPI Python service. Hiện đang sử dụng `asyncpg` (PostgreSQL driver) và truy vấn PostgreSQL (`$1`, `UPDATE ... RETURNING`, `jsonb`). Đã có OKF Adapter (stub/http/python), CV parser quy tắc, Matching Service có cache Redis, RabbitMQ consumer cơ bản.
  - `frontend`: Next.js 14 App Router + Pure CSS module/variables. Mới chỉ dựng giao diện cơ bản (Home `/`, Jobs `/jobs`, Login `/login`, Register `/register`). Toàn bộ Student Portal, Employer Portal, Admin Panel, Notification Center, CV Viewer, Application Tracking đều CHƯA CÓ.
  - `db`: Hiện có `00_create_database.sql`, `01_schema.sql` (46 bảng theo PostgreSQL), `schema.sql` (31 bảng theo PostgreSQL + pgvector), `seed.sql`. CHƯA CÓ hệ thống migrations MySQL 8.4 chuẩn hóa 52 bảng.
  - `docker-compose.yml`: Cấu hình chạy service `postgres: pgvector/pgvector:pg16`. Cần chuyển đổi sang `mysql:8.4`.
  - `.github/workflows/ci.yml`: Đang chạy CI với image `pgvector/pgvector:pg16` và lệnh `psql`.

### 1.2. Phân loại tình trạng các Story & Tính năng
- **DONE:** Core Auth Login/Register cơ bản, Outbox pattern cơ bản, OKF Adapter stub cơ bản.
- **PARTIAL:** CV Upload & Outbox (thiếu frontend & consent UI), Job Search & Management (thiếu scheduled auto-close, thiếu UI quản trị HR), Application workflow (thiếu UI Student/Employer, lỗi cú pháp DB), Matching Score (thiếu hiển thị trực quan).
- **MISSING:**
  - Must-have: ST-22 (Email Verification), ST-23 (Forgot Password), ST-24 (Logout All Devices), ST-25/TS-11/AD-11 (Data/Account Deletion), HR-04 (Auto Close Expired Jobs Scheduled), TS-10 (Consumer Idempotency table & lock), ADR-01 (Rate Limiting, Correlation ID, Structured Logging), ST-12 (Skill Gap Roadmap), Advanced Feature (ST-09 Semantic Search / ST-13 Mock Interview).
  - Should-have: ST-03 (Google OAuth), HR-13 (Manage Recruiter members), ST-19/HR-10/AD-13 (Company Review & Moderation), ST-21/HR-12/AD-08 (AI Feedback), HR-07 (AI Screening), ST-07 (AI CV Improvement), ST-18.2 (Email Interview Reminder), AD-07.2 (Notification Delivery Logs), AD-09 (Skill Categories), AD-10 (AI Model Versions).
  - Toàn bộ UI Portal (Student 15 màn hình, Employer 12 màn hình, Admin 11 màn hình, Shared Frontend).
- **BLOCKED:**
  - Docker Desktop daemon trên máy host đang tắt (cần start Docker Desktop để chạy E2E compose).
  - Git remote push yêu cầu xác thực GitHub credentials (cần thông báo lệnh cụ thể).

---

## 2. REQUIREMENT COVERAGE MATRIX & IMPLEMENTATION ROADMAP

| Story ID | Chức năng / Yêu cầu | Tình trạng | Module / Files liên quan | Phụ thuộc & Rủi ro | Ưu tiên | Test cần thực hiện | Acceptance Criteria (AC) |
|---|---|---|---|---|---|---|---|
| **ST-01** | Student & HR Registration | PARTIAL | `backend/core/src/modules/auth/*`, `frontend/app/register/*` | DB Users table; Business cần Admin duyệt | Must | Unit test validation; Integration test duplicate email | Đăng ký thành công, mã hóa mật khẩu bcrypt, tạo profile/company mặc định, gán role chính xác. |
| **ST-02** | User Login & JWT Issuance | DONE | `backend/core/src/modules/auth/*`, `frontend/app/login/*` | JWT Secret, Refresh token rotation | Must | Unit test auth service; Integration test wrong password, locked user | Trả về Access Token (15m), Refresh Token (7d), chặn tài khoản LOCKED hoặc PENDING (HR). |
| **ST-03** | Google Login (OAuth 2.0) | MISSING | `backend/core/src/modules/auth/*`, `frontend/app/login/*`, `oauth_accounts` | Google Client ID/Secret, OAuth consent screen | Should | Mock OAuth callback test; Account linking test | Người dùng có thể đăng nhập bằng Google; tự động liên kết tài khoản nếu email trùng khớp. |
| **ST-04** | Refresh Token Rotation & Session | DONE | `backend/core/src/modules/auth/*`, `frontend/lib/api.ts` | Redis / DB tokens | Must | Token rotation test; Replay attack test | Refresh token cũ bị thu hồi ngay khi cấp cặp token mới; phát hiện token giả mạo. |
| **ST-22** | Email Verification | MISSING | `backend/core/src/modules/auth/*`, `backend/core/src/modules/mail/*`, `auth_tokens` | SMTP config (Nodemailer), Mail template | Must | Token expiry test; Single-use verification test; Anti-abuse test | Gửi link/token xác thực qua email; token hết hạn sau 24h; chỉ dùng được 1 lần; kích hoạt status `ACTIVE`. |
| **ST-23** | Forgot Password & Reset | MISSING | `backend/core/src/modules/auth/*`, `backend/core/src/modules/mail/*`, `auth_tokens` | SMTP config, timing-safe response | Must | Non-enumeration test; Reset token validity test | Không tiết lộ email có tồn tại hay không; gửi email chứa token có hạn (15-30m); đổi mật khẩu thu hồi mọi refresh token. |
| **ST-24** | Logout All Devices | MISSING | `backend/core/src/modules/auth/*`, `refresh_tokens` | AuthGuard, RevokeAll logic | Must | Integration test active sessions revoked | Endpoint `POST /auth/logout-all` thu hồi tất cả refresh tokens của user; vô hiệu hóa phiên trên mọi thiết bị. |
| **ST-25 / TS-11 / AD-11** | Account & Data Deletion Workflow | MISSING | `backend/core/src/modules/profile/*`, `backend/core/src/modules/admin/*`, `data_deletion_requests` | MinIO file deletion, Cascade DB rules, Retention policy | Must | Deletion request lifecycle test; S3 file wipe test; Audit log verification | Student gửi yêu cầu xoá; hệ thống kiểm tra điều kiện (không có application đang active); background job xoá file S3/MinIO và ẩn/xoá PII; lưu audit log. |
| **ST-05** | CV Upload & File Validation | PARTIAL | `backend/core/src/modules/cvs/*`, `frontend/app/student/cvs/*` | MinIO S3 bucket, Outbox event | Must | File size limit (>5MB 413), MIME check (magic bytes PDF/DOCX) | Chặn file không đúng định dạng hoặc > 5MB; lưu storage key an toàn; tạo outbox event `cv.uploaded`. |
| **ST-20** | AI Processing Consent Management | PARTIAL | `backend/core/src/modules/cvs/*`, `frontend/app/student/consent/*`, `cv_processing_consents` | Privacy Policy, Legal terms | Must | Consent gate test (chặn upload khi chưa consent); Revoke consent test | Bắt buộc người dùng đồng ý điều khoản xử lý dữ liệu AI trước khi upload CV; lưu thời gian và phiên bản điều khoản. |
| **ST-06** | CV Parsing & Text Extraction | PARTIAL | `backend/ai/app/cv_parser.py`, `backend/ai/app/consumer.py`, `cv_versions`, `cv_skills` | RabbitMQ event `cv.uploaded`, PDF/DOCX extraction library | Must | Unit test section splitting; Skill normalization test; ATS scoring test | Trích xuất học vấn, kinh nghiệm, kỹ năng chuẩn hóa; tính ATS score; cập nhật trạng thái PARSED/FAILED; bắn event `cv.parsed`. |
| **ST-07** | AI CV Improvement Suggestions | MISSING | `backend/ai/app/llm_gateway.py`, `backend/core/src/modules/cvs/*`, `cv_improvement_suggestions` | LLM Gateway / Rules, Budget limits | Should | LLM timeout fallback test; Suggestion schema test | Phân tích điểm yếu trong CV (thiếu định lượng, từ khóa chưa tối ưu) và đề xuất cải thiện cụ thể. |
| **ST-08** | Job Search & Filtering | PARTIAL | `backend/core/src/modules/jobs/*`, `frontend/app/jobs/*` | MySQL Index / Full-text search | Must | SQL injection test; Filter by field, type, salary test | Tìm kiếm tin tuyển dụng đã PUBLISHED; lọc đa tiêu chí; phân trang chính xác; không dùng PostgreSQL ILIKE. |
| **ST-09** | Semantic Search (Vector/Embeddings) | MISSING | `backend/ai/app/embeddings.py`, `backend/core/src/modules/jobs/*`, `job_embeddings` | Embedding Model (SentenceTransformers / OpenAI), Vector search storage | Must (Adv. Candidate) | Query latency test (<500ms); Cosine similarity ranking test | Tìm kiếm công việc theo ngữ nghĩa mô tả ứng viên; xếp hạng tương đồng ngữ nghĩa. |
| **ST-10** | Job Detail & Bookmarking | PARTIAL | `backend/core/src/modules/jobs/*`, `frontend/app/jobs/[id]/*`, `job_bookmarks` | Relations JobPosting, Company, JobSkill | Must | Bookmark toggle test; Saved jobs listing test | Xem chi tiết tin tuyển dụng, danh sách kỹ năng yêu cầu; lưu và bỏ lưu công việc yêu thích. |
| **ST-11** | Match Score Visualization | PARTIAL | `backend/core/src/modules/match/*`, `backend/ai/app/matching.py`, `frontend/app/student/match/*` | OKF Adapter, Redis cache, Ownership check | Must | Cache hit/miss test; Permission check (chỉ xem CV của mình); Score scale test | Hiển thị điểm tương đồng (0-100), kỹ năng khớp, kỹ năng còn thiếu, cảnh báo tính chất tham khảo. |
| **ST-12** | Skill Gap Roadmap | MISSING | `backend/core/src/modules/skills/*`, `backend/ai/app/roadmap.py`, `skill_roadmaps`, `skill_roadmap_items` | Match results, Job skills, Skill dictionary | Must | Gap calculation test; Roadmap milestone generation test | So sánh CV với Job yêu cầu; phân tích gap kỹ năng; sinh lộ trình học tập từng giai đoạn kèm tài nguyên gợi ý. |
| **ST-13** | Mock Interview (AI Question & Answer) | MISSING | `backend/ai/app/mock_interview.py`, `backend/core/src/modules/interview/*`, `mock_interview_sessions` | LLM Gateway, Prompt Engineering | Must (Adv. Candidate) | Session state test; Feedback generation test; Context retention test | Tạo phiên phỏng vấn thử theo JD; sinh câu hỏi kỹ thuật/hành vi; chấm điểm câu trả lời và đưa nhận xét cải thiện. |
| **ST-14** | Student Profile & Skills Management | PARTIAL | `backend/core/src/modules/profile/*`, `frontend/app/student/profile/*`, `candidate_profiles` | `educations`, `experiences`, `certifications`, `candidate_skills` | Must | Profile CRUD test; Skill proficiency update test | Quản lý học vấn, kinh nghiệm thực tập, chứng chỉ và mức độ thành thạo kỹ năng. |
| **ST-15** | Job Application Submission | PARTIAL | `backend/core/src/modules/applications/*`, `frontend/app/jobs/[id]/apply/*`, `applications` | Unique constraint (student, job), parsed CV version | Must | Duplicate application prevention (409); Closed job apply prevention (422) | Ứng tuyển với CV đã phân tích; đính kèm cover letter; lưu snapshot Match Score tại thời điểm nộp; gửi thông báo tới HR. |
| **ST-16** | Application Tracking | PARTIAL | `backend/core/src/modules/applications/*`, `frontend/app/student/applications/*` | `application_status_history` | Must | Application history audit test; Status timeline test | Ứng viên theo dõi tiến trình hồ sơ (SUBMITTED -> UNDER_REVIEW -> INTERVIEW -> ACCEPTED/REJECTED); xem lịch sử đổi trạng thái. |
| **ST-16.1** | Withdraw Application | PARTIAL | `backend/core/src/modules/applications/*` | Status machine rules | Must | State transition validation test | Rút hồ sơ khi đang ở trạng thái cho phép (SUBMITTED, UNDER_REVIEW); không được rút khi đã phỏng vấn/kết thúc. |
| **HR-01 / HR-02** | Company Profile & Verification | PARTIAL | `backend/core/src/modules/jobs/*`, `frontend/app/employer/profile/*`, `companies` | Admin verification approval | Must | Profile update test; Verification badge check | Doanh nghiệp cập nhật thông tin (tên, logo, website, mô tả, quy mô); chờ Admin xác minh. |
| **HR-03** | Create Job & Submit for Moderation | PARTIAL | `backend/core/src/modules/jobs/*`, `frontend/app/employer/jobs/create/*` | JobSkill relation, Salary validation | Must | Salary range check (`min <= max`); Status PENDING check | Tạo tin tuyển dụng với danh sách kỹ năng bắt buộc/ưu tiên; trạng thái ban đầu là PENDING chờ kiểm duyệt. |
| **HR-04** | Edit, Close & Auto-close Expired Jobs | PARTIAL | `backend/core/src/modules/jobs/*`, `frontend/app/employer/jobs/*` | NestJS `@Cron` scheduled task, Outbox event | Must | Scheduled close test; Re-indexing trigger on edit test | Tự động chuyển tin sang CLOSED khi `expires_at < NOW()`; cho phép HR chủ động đóng tin; cập nhật tin bắn event `job.updated`. |
| **HR-05 / HR-06** | Applicant List & Candidate Ranking | PARTIAL | `backend/core/src/modules/applications/*`, `frontend/app/employer/candidates/*` | Score ordering, Ownership check | Must | HR ownership authorization (403); Sorting by match score / applied date | HR chỉ xem được ứng viên nộp vào tin của công ty mình; lọc theo điểm số tối thiểu; sắp xếp theo Match Score hoặc ngày nộp. |
| **HR-07** | AI Candidate Screening | MISSING | `backend/ai/app/screening.py`, `backend/core/src/modules/applications/*`, `ai_screening_results` | LLM Gateway / Screening rules | Should | Screening criteria match test; Score justification test | Hỗ trợ HR tóm tắt độ phù hợp của ứng viên theo tiêu chí tuyển dụng; đưa ra nhận định sơ bộ (tính chất tham khảo). |
| **HR-08** | Application Status Management (State Machine) | PARTIAL | `backend/core/src/modules/applications/*`, `backend/core/src/modules/applications/status-machine.ts` | State machine transitions, Notifications | Must | Valid transitions test; Invalid transition rejection (422); Notification on change | Chuyển trạng thái ứng viên theo quy trình nghiêm ngặt; ghi nhận `application_status_history`; bắn thông báo đến ứng viên. |
| **HR-09** | Interview Scheduling | MISSING | `backend/core/src/modules/interviews/*`, `frontend/app/employer/interviews/*`, `interviews` | Application state `INTERVIEW` | Should | Interview scheduling validation; Conflict detection test | HR đặt lịch phỏng vấn (thời gian, hình thức Online/Offline, địa điểm/link meeting); tự động chuyển trạng thái hồ sơ. |
| **HR-13** | Company Recruiter Management | MISSING | `backend/core/src/modules/companies/*`, `frontend/app/employer/team/*`, `company_members` | Role-based authorization | Should | Invite member test; Remove member test; Role check | Chủ doanh nghiệp thêm/xóa thành viên tuyển dụng vào công ty; phân quyền quản lý tin. |
| **ST-18** | In-App Notifications Center | PARTIAL | `backend/core/src/modules/notifications/*`, `frontend/app/notifications/*` | RabbitMQ consumer, Deduplication key | Must | Event-driven notification test; Mark as read test; Deduplication test | Nhận thông báo khi CV xử lý xong, khi trạng thái hồ sơ thay đổi, khi có lịch phỏng vấn; đánh dấu đã đọc. |
| **ST-18.2** | Email Interview Reminder | MISSING | `backend/core/src/modules/mail/*`, `backend/core/src/modules/interviews/*` | SMTP Service, Scheduled Cron | Should | Scheduled reminder trigger test (24h/2h trước phỏng vấn) | Tự động gửi email nhắc lịch phỏng vấn trước 24 giờ cho ứng viên và HR. |
| **ST-19 / HR-10 / AD-13** | Company Reviews & Moderation | MISSING | `backend/core/src/modules/reviews/*`, `frontend/app/reviews/*`, `company_reviews` | Moderation status (PENDING, APPROVED, REJECTED) | Should | Review submission test (chỉ sinh viên đã thực tập/ứng tuyển); Admin approve/reject test | Sinh viên đánh giá công ty (rating 1-5 sao, nhận xét); nội dung qua kiểm duyệt của Admin trước khi hiển thị công khai. |
| **ST-21 / HR-12 / AD-08** | AI Feedback & Admin Resolution | MISSING | `backend/core/src/modules/feedback/*`, `ai_feedback` | User reporting, Admin review | Should | Feedback submission test; Status resolution test | Người dùng phản hồi về độ chính xác của AI (CV parse sai, Match Score vô lý); Admin xem xét và điều chỉnh. |
| **AD-01** | Admin Dashboard & System Overview | PARTIAL | `backend/core/src/modules/admin/*`, `frontend/app/admin/dashboard/*` | Aggregated SQL queries | Must | Dashboard metrics accuracy test | Hiển thị tổng số sinh viên, doanh nghiệp, tin tuyển dụng, lượt nộp đơn, số lượt phân tích CV. |
| **AD-02 / AD-03** | User Account Management & Moderation | PARTIAL | `backend/core/src/modules/admin/*`, `frontend/app/admin/users/*` | `moderation_records`, Session revocation | Must | Lock account revokes active tokens test; Filter users test | Danh sách người dùng; phê duyệt tài khoản doanh nghiệp; khóa/mở khóa tài khoản; khóa tài khoản lập tức thu hồi mọi session. |
| **AD-04** | Job Posting Approval & Moderation | PARTIAL | `backend/core/src/modules/admin/*`, `frontend/app/admin/jobs/*` | Outbox event `job.published`, Moderation log | Must | Approve job publishes event test; Reject job with reason test | Kiểm duyệt tin tuyển dụng chờ duyệt; phê duyệt đưa tin lên sàn và bắn event cho AI/Search; từ chối kèm lý do. |
| **AD-06** | AI Activity Logs | PARTIAL | `backend/core/src/modules/admin/*`, `frontend/app/admin/ai-logs/*`, `ai_activity_logs` | No PII in logs, Metrics aggregation | Must | AI logs query test; Privacy audit (không chứa nội dung CV thô) | Theo dõi số lượng cuộc gọi AI, tỷ lệ cache hit, độ trễ trung bình, tỷ lệ lỗi theo từng loại tác vụ. |
| **AD-07.2** | Notification Delivery Logs | MISSING | `backend/core/src/modules/admin/*`, `notification_delivery_logs` | Email / Push sender audit | Should | Delivery log tracking test | Ghi nhận nhật ký gửi email/thông báo, trạng thái thành công/thất bại, thời gian gửi. |
| **AD-09** | Skill Category Management | MISSING | `backend/core/src/modules/skills/*`, `frontend/app/admin/skills/*`, `skills`, `skill_categories` | Skill taxonomy | Should | Skill category CRUD test; Alias association test | Quản lý danh mục kỹ năng (Frontend, Backend, DevOps, Data,...), thêm từ đồng nghĩa (alias). |
| **AD-10** | AI Model Version Management | MISSING | `backend/core/src/modules/admin/*`, `ai_model_versions` | Configuration management | Should | Model version switch test; Active model audit | Quản lý phiên bản mô hình AI (OKF v1/v2, LLM provider, prompt version); ghi nhận lịch sử thay đổi. |
| **TS-10** | Consumer Idempotency & Fault Tolerance | PARTIAL | `backend/core/src/modules/infra/messaging.service.ts`, `backend/ai/app/consumer.py` | Unique constraint / Redis lock / Processed events table | Must | Duplicate message handling test; Re-delivery safety test | Đảm bảo xử lý an toàn khi RabbitMQ gửi lại message trùng; không duplicate dữ liệu; lỗi chuyển vào DLQ. |
| **ADR-01** | Cross-Cutting Concerns | PARTIAL | `backend/core/src/common/*`, `backend/ai/app/main.py` | NestJS Interceptors, Middleware, Rate Limiter | Must | Rate limit test (HTTP 429); Correlation ID propagation test; Sensitive data masking test | Thêm Correlation ID (X-Correlation-ID) qua HTTP & Message; Rate Limiting (Redis-backed); Structured logging (Winston/Pino); che giấu token/mật khẩu trong logs. |
| **DB-STD** | MySQL 8.4 Standardization (52 Tables) | PARTIAL | `db/migrations/*`, TypeORM config, AI db pool | MySQL 8.4 syntax, Migrations 0001-0006 | Must | Migration up/down test; FK constraints test; Schema validation test | Chuyển đổi toàn bộ schema sang MySQL 8.4; 52 bảng hoàn chỉnh; loại bỏ hoàn toàn cú pháp PostgreSQL. |

---

## 3. LỰA CHỌN ADVANCED FEATURE (ST-09 VS ST-13)

### Phân tích so sánh:
1. **ST-09 — Semantic Search (Vector Search JD & Candidate Profiles):**
   - *Ưu điểm:* Tích hợp tự nhiên với luồng tìm kiếm việc làm; sinh viên tìm việc theo từ khóa tự nhiên hoặc mô tả bản thân; có thể dùng thư viện mã nguồn mở local (sentence-transformers: `all-MiniLM-L6-v2`) hoặc pgvector/MySQL fulltext/vector index mà không tốn chi phí API trả phí.
   - *Rủi ro:* MySQL 8.4 bản tiêu chuẩn chưa có native vector index chuyên dụng như pgvector (cần lưu vector dưới dạng JSON/BLOB và tính dot product bằng hàm/script hoặc tích hợp OpenSearch profile `search` đã có trong compose).
2. **ST-13 — Mock Interview (Phỏng vấn thử mô phỏng với AI):**
   - *Ưu điểm:* Tính năng trực quan, giá trị thực tiễn rất cao cho sinh viên chuẩn bị phỏng vấn, tạo điểm nhấn lớn khi demo bảo vệ khóa luận tốt nghiệp. Kiến trúc có thể chạy qua LLM Adapter (hỗ trợ OpenAI, Gemini hoặc Local LLM như Ollama).
   - *Rủi ro:* Cần quản lý chi phí API LLM và độ trễ response. Tuy nhiên có thể thiết lập mock provider / cached question bank khi chưa có API key trả phí.

**Đề xuất lựa chọn:** **ST-13 (Mock Interview)** là Advanced Feature chính vì:
- Mang lại trải nghiệm tương tác trực tiếp ấn tượng nhất cho hội đồng chấm tốt nghiệp.
- Giải quyết bài toán chuẩn bị xin việc thực tế của sinh viên (đúng tôn chỉ của Proposal).
- Đã có sẵn thiết kế bảng `mock_interview_sessions` và `mock_interview_qa` trong database schema 52 bảng.
- ST-09 có thể hỗ trợ ở mức độ Semantic Job Matching kết hợp với OKF và MySQL Fulltext Search.

---

## 4. KẾ HOẠCH TRIỂN KHAI THEO MILESTONES (M0 - M9)

### Milestone M0: Repository Audit & Implementation Plan (Hiện tại)
- Khảo sát toàn bộ mã nguồn, tài liệu, xác định gap & blockers.
- Tạo `docs/IMPLEMENTATION_ROADMAP.md`, `docs/DATABASE_CONVENTIONS.md`, `docs/OPEN_DECISIONS.md`.
- Trình người dùng phê duyệt trước khi sửa code.

### Milestone M1: Git, Database MySQL 8.4 & Docker Compose Core E2E
- Chuẩn hóa migration database MySQL 8.4 (52 bảng) từ `0001-init` đến `0006`.
- Thay thế driver PostgreSQL (`pg`, `asyncpg`) bằng `mysql2` trong NestJS và `aiomysql`/`asyncmy` trong FastAPI.
- Cập nhật TypeORM entities và câu lệnh raw SQL (`ILIKE` -> `LIKE`, `::int` -> `CAST`, `NULLS LAST` -> MySQL order).
- Cập nhật `docker-compose.yml` chạy MySQL 8.4, Redis, RabbitMQ, MinIO, Core, AI, Web.
- Cập nhật `.github/workflows/ci.yml` sử dụng MySQL 8.4 service container.
- Kiểm thử luồng E2E: Đăng ký -> Upload CV -> MinIO -> RabbitMQ -> AI Parse -> MySQL -> Match Score.

### Milestone M2: Backend Must-Have Features
- **ST-22:** Email Verification (`auth_tokens`, SMTP mail service).
- **ST-23:** Forgot Password & Reset (`auth_tokens`, timing-safe flow).
- **ST-24:** Logout All Devices (thu hồi refresh tokens).
- **ST-25 / TS-11 / AD-11:** Data Deletion Workflow (`data_deletion_requests`, background job).
- **HR-04:** Scheduled Auto Close Expired Jobs (`@Cron`).
- **TS-10:** Consumer Idempotency (bảng `processed_events`, lock, DLQ).
- **ADR-01:** Correlation ID middleware, Rate Limiter (`@nestjs/throttler`), structured logging.
- **ST-12:** Skill Gap Roadmap API.
- **ST-13:** Mock Interview Session & QA API.

### Milestone M3: Frontend — Student Portal
- Cấu trúc Navigation & Layout cho Student Portal.
- Student Dashboard (Tổng quan hồ sơ, trạng thái ứng tuyển, gợi ý việc làm).
- Profile & Skills Management (Học vấn, kinh nghiệm, kỹ năng thành thạo).
- Consent Management (Đồng ý điều khoản xử lý dữ liệu AI).
- CV Upload & CV Extraction Viewer (Xem kết quả parse ATS, danh sách kỹ năng trích xuất).
- Job Detail, Bookmark Jobs & Match Score Radar/Progress Visualization.
- Job Application Modal & Application Tracking Timeline.
- Withdraw Application Action.
- Notification Center (Đánh dấu đã đọc, điều hướng).
- Skill Gap Roadmap Viewer (Lộ trình học tập trực quan).
- Mock Interview Interface (Luyện phỏng vấn với AI).

### Milestone M4: Frontend — Employer Portal
- Employer Dashboard (Thống kê tin đăng, hồ sơ mới nộp, lịch phỏng vấn).
- Company Profile Management.
- Job Management: Create Job, Edit Job, Submit for Approval, Close Job.
- Applicant Management: Danh sách ứng viên theo tin tuyển dụng, sắp xếp theo Match Score.
- Candidate CV Viewer & Application Status Management (State Machine Actions).
- Interview Scheduling Modal & Calendar/List View.

### Milestone M5: Frontend — Admin Panel
- Admin Dashboard (Metrics thống kê người dùng, tin đăng, hồ sơ, cuộc gọi AI).
- Account Management: Danh sách tài khoản, phê duyệt Business, khóa/mở khóa tài khoản.
- Job Moderation: Duyệt / từ chối tin tuyển dụng.
- AI Activity Logs Viewer (Độ trễ, lỗi, cache hit).
- Review Moderation (Kiểm duyệt đánh giá công ty).
- AI Feedback Management (Xem và xử lý phản ánh của người dùng).
- Skill Category Management (Quản lý từ khóa kỹ năng).
- AI Model Version Management.

### Milestone M6: Backend Should-Have Features
- **ST-03:** Google OAuth Login.
- **HR-13:** Recruiter Management in Company (`company_members`).
- **ST-19 / HR-10 / AD-13:** Company Reviews & Moderation.
- **ST-21 / HR-12 / AD-08:** AI Feedback system.
- **HR-07:** AI Candidate Screening.
- **ST-07:** AI CV Improvement.
- **ST-18.2:** Email Interview Reminder.
- **AD-07.2:** Notification Delivery Logs.
- **AD-09:** Skill Categories.
- **AD-10:** AI Model Versions.

### Milestone M7: Documentation & Architecture Alignment
- Cập nhật Database Design Document sang MySQL 8.4 (52 bảng, ERD, Schema dictionary).
- Cập nhật Architecture Document (Cập nhật Sequence & Class diagrams khớp với runtime thực tế).
- Cập nhật User Story Document & Requirement Traceability Matrix.
- Cập nhật UI Design Document (Khớp với các màn hình đã triển khai).

### Milestone M8: Testing, Security, Performance & Demo Preparation
- Unit & Integration Tests cho toàn bộ module Backend & AI.
- End-to-End Tests (Cypress / Playwright hoặc Supertest luồng hoàn chỉnh).
- Security Audit: Injection, IDOR, XSS, Role bypass, Rate limiting, Token lifecycle.
- Performance Verification (P-07 Search time, P-08 Match score calculation time).
- Chuẩn bị kịch bản UAT và bộ dữ liệu Demo an toàn (Seed data hoàn chỉnh).

### Milestone M9: Could-Have Features (Sau khi hệ thống ổn định)
- HR-09.2 Google Calendar Sync.
- AD-07.1 Notification Type Settings.
- ST-17.1 & ST-17.2 Application & CV View Statistics.
- ST-27 Skill Trends & ST-28 Career Recommendations.

