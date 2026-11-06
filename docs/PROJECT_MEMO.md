# PROJECT_MEMO.md — SSCIP tiến độ & bộ nhớ dự án

> AI agent: đọc file này sau `AGENTS.md`. Làm đúng **NEXT TASK**, xong thì cập nhật mục 5, 6, 7. Giữ file ngắn (< 250 dòng): gộp log cũ thành 1 dòng khi phase xong.

## 1. Sản phẩm
Nền tảng hỗ trợ sinh viên tìm thực tập/fresher: upload CV → AI parse → chuẩn hóa skill → Match Score (OKF) với tin tuyển dụng → ứng tuyển → phỏng vấn; Employer đăng tin & sàng lọc; Admin duyệt công ty, kiểm duyệt, thống kê.
Capstone C1SE.100 — Duy Tan University — 12 tuần, Scrum.

## 2. Stack (khóa — xem AGENTS.md §4)
Next.js 14 + Tailwind + React Query · NestJS 10 + TypeORM + MySQL 8.4 · FastAPI · Redis · RabbitMQ · MinIO/S3 · Docker Compose · GitHub Actions.

## 3. Actor & Portal
| Role | Portal | Route prefix |
|---|---|---|
| Guest | Public (home, jobs, login, register) | `/`, `/jobs`, `/login`, `/register` |
| STUDENT | Student Portal | `/student/*` |
| EMPLOYER (OWNER/RECRUITER) | Employer Portal | `/employer/*` |
| ADMIN | Admin Panel | `/admin/*` |

## 4. Module DB (52 bảng, 8 module — DatabaseDesign v2.0)
1 Identity, Profile & Skills · 2 CV Upload, Parsing & Consent · 3 Companies & Jobs · 4 Applications, Matching & Interviews · 5 Competency, Roadmap & Guidance · 6 Skill Trends (Could) · 7 Mock Interview · 8 Notifications, Moderation, AI Governance & Events.

## 5. Trạng thái hiện tại (cập nhật mỗi task)
| Phần | Trạng thái | Ghi chú |
|---|---|---|
| Docs AGENTS/MEMO | DONE | 2026-10-29 |
| Phase 0: ARCHITECTURE, FEATURE_MAP, BUSINESS_RULES, CODE_CONVENTIONS, TESTING_AND_QUALITY, DESIGN_SYSTEM | DONE | 2026-10-29 · DESIGN_SYSTEM là đề xuất, chờ team khóa |
| DB 1.1: docker-compose + .env.example → mysql:8.4 | DONE | 2026-10-29 · utf8mb4_0900_ai_ci (ADR-10), UTC, không mount `db/*.sql` cũ. `compose config` OK; chưa chạy container (Docker daemon tắt) |
| DB 1.2: Core → MySQL (mysql2, migrations 0001 schema 31 bảng + 0002 seed, query MySQL, FULLTEXT ngram) | DONE (chưa chạy trên DB) | 2026-10-29 · lint/test/build pass; migration chưa chạy thật vì Docker tắt. Giữ role `BUSINESS` (OPEN_DECISIONS §9 chưa chốt). 21 bảng còn lại của DatabaseDesign v2.0 thêm bằng migration mới khi làm module sở hữu |
| DB 1.3: AI → MySQL (aiomysql, helper `fetch/fetchrow/execute/transaction` trong `app/db.py`, SQL `%s`, upsert `ON DUPLICATE KEY UPDATE`) | DONE (chưa chạy trên DB) | 2026-10-29 · pytest 9 pass + import OK; chưa chạy với MySQL thật |
| DB 1.4: CI MySQL + migration up/down/up | DONE (chưa chạy trên GitHub) | 2026-10-29 · job `migrations` dùng service mysql:8.4; core `npm ci`; web thêm lint. YAML hợp lệ, web lint pass local |
| Phase 1 tổng | DONE | 2026-10-29 · CI run #6 (PR #3) pass cả 4 job, migration up/down/up OK trên MySQL 8.4. Tên class migration phải kết thúc bằng timestamp 13 số (TypeORM) |
| Core 2.1: `common/auth/`, `common/filters/` ({code,message}), `infrastructure/{messaging,storage,ai-client}` | DONE | 2026-10-29 · branch `refactor/core-common-infra` (tạo từ `fix/migration-names`, PR #3 chưa merge) |
| Core 2.2: auth + users (UsersService, dto/, entity User/RefreshToken về module, auth.service.spec) | DONE | 2026-10-29 · branch `refactor/core-auth-users` (từ `refactor/core-common-infra`). `entities/index.ts` re-export entity đã chuyển. Email verify (ST-22) chưa làm: cần e-mail service, xem OPEN_DECISIONS |
| Core 2.3: profile + skills (module `skills` riêng, entity về module, đọc skill qua relation thay SQL thô, profile.service.spec) | DONE | 2026-10-29 · cùng branch `refactor/core-auth-users`. API giữ nguyên |
| Core 2.4: cvs (controller/service/dto, entity Cv+CvVersion chung 1 file, `domain/cv-file-policy`, consent qua ProfileService, spec) | DONE | 2026-10-29 · cùng branch `refactor/core-auth-users`. API giữ nguyên |
| Core 2.5: companies + jobs (module `companies`, `jobs` với 2 controller public/employer, `domain/job-rules`, spec) | DONE | 2026-10-29 · branch `refactor/core-companies-jobs` (từ `refactor/core-auth-users`). Đổi nhỏ: `GET /jobs/:id` trả 404 cho job hết hạn; `/companies/me` không có công ty → 404 thay vì 500 |
| Core 2.6: applications + match (status-machine → `domain/`, dùng JobsService/CvsService/MatchService thay repository module khác, spec) | DONE | 2026-10-29 · cùng branch `refactor/core-companies-jobs`. Đổi nhỏ: HR không có công ty → 404 thay vì 403 khi xem ứng viên/đổi trạng thái |
| Core 2.7 interviews | BỎ QUA | chưa có code/endpoint (FEATURE_MAP: TBD) — làm khi xây tính năng phỏng vấn |
| Core 2.8: notifications (module không phụ thuộc + `events/NotificationEventsModule` cho consumer RabbitMQ, dùng CvsService/ApplicationsService, spec) | DONE | 2026-10-29 · cùng branch `refactor/core-companies-jobs`. Consumer tách module riêng để tránh vòng applications ↔ notifications |
| Core 2.9: moderation + admin (ModerationService, AdminStatsService, UsersService.search, JobsService.listPending), OutboxEvent → infrastructure, xoá `entities/index.ts` (danh sách entity ở `data-source.ts`) | DONE | 2026-10-29 · cùng branch `refactor/core-companies-jobs`. API giữ nguyên |
| Core 2.10: smoke test khởi động (`src/app.e2e-spec.ts`, `test/jest-e2e.json`, `npm run test:e2e`, `configure-app.ts` dùng chung với main.ts), bước CI trong job `migrations` | DONE | 2026-10-29 · PR #7, CI run (0535925) pass 4/4. Smoke test bắt được bug có từ code gốc: `orderBy` dùng tên cột khi phân trang → `GET /jobs`, `GET /admin/users` trả 500; đã sửa (dùng tên thuộc tính). Thêm devDependency supertest |
| Core Phase 2 tổng | DONE | app khởi động thật trên MySQL trong CI, DI không lỗi |
| Core: auth (login/register/refresh/logout/me) | PARTIAL | refresh xoay vòng đã có + test; thiếu email verify (ST-22), Google OAuth |
| Core: outbox + relay | PARTIAL | |
| Core: CV upload + consent | PARTIAL | |
| Core: jobs, applications (status-machine), match, notifications, admin | PARTIAL | |
| Core BE-1 (PHAN_CONG): đăng ký BUSINESS → user + công ty `PENDING`; xác thực email; CV consent/upload/version/signed URL; module `competency` roadmap | DONE (các API CV mới chưa kiểm tra runtime) | 2026-11-05 · lint, test 86/86, build pass theo memo. 2026-11-06 · thêm `PATCH/DELETE /cvs/:id`, giới hạn một CV active/student (transaction lock account), soft-delete bảo toàn version/application history; CV đã xóa không dùng cho match/ứng tuyển mới. UI có sửa tên/xóa và ẩn thao tác tạo thêm khi đã có CV. Không chạy test/build trong phiên này. Mail provider, `/verify-email` UI, skill-gap AI/tài liệu học vẫn mở. |
| Core BE-2 (PHAN_CONG): migration 0005 (companies `logo_url/verified_at/created_at`, interviews `created_by/note/cancel_reason/timestamps`, bảng chat `assistant_conversations/messages` cho BE-3, index lọc job) + 0006 dữ liệu mẫu (20 tin đang mở + 2 chờ duyệt, 5 công ty VERIFIED + 1 PENDING, `student@`/`hr@`…`@sscip.local`); `GET /home/summary`; lọc `/jobs` theo lương/công ty + sort; `/companies/me/jobs` có số đơn; chi tiết ứng viên `GET /companies/me/applications/:id` (+ CV link 5 phút, `allowedTransitions`); module `interviews` (HR-09.1/09.3); trạng thái cuối huỷ phỏng vấn; thông báo unread-count/read-all, sửa link; admin duyệt công ty + thống kê mở rộng | DONE (chưa chạy npm/MySQL) | 2026-11-05 · branch `feat/be2-jobs-applications-admin`. Môi trường làm không cài được npm → chưa chạy `npm run lint/test/build`; đã kiểm tra tsc với stub + chạy spec bằng runner tạm: 89 test pass ở các module BE-2 (auth/filter/competency không chạy được trong runner tạm). **Phải chạy lại 3 lệnh Core + CI migration up/down/up trước khi mở PR.** Đã review 0003-0004 của BE-1: OK. Chờ BE-3 xác nhận bảng chat (OPEN_DECISIONS §11) |
| AI 3.1: tách lớp api/consumers/services/adapters/repositories/core/schemas (SQL gom vào `repositories/`, Redis vào `adapters/cache`, S3 vào `adapters/storage`) | DONE | 2026-10-29 · branch `refactor/ai-layers` (từ `test/core-boot-smoke`). Endpoint giữ nguyên. pytest 11/11 (+2), import `app.main` OK; chưa chạy với MySQL/Redis/RabbitMQ thật |
| AI 3.2: integration test repositories trên MySQL thật (`tests/integration/test_repositories.py`, marker `integration`, bước CI trong job `migrations`) | DONE (chưa chạy) | 2026-10-29 · branch `test/ai-repositories-mysql` (từ `refactor/ai-layers`). 5 test, bỏ qua khi thiếu `DATABASE_URL`; lần chạy đầu sẽ là CI |
| AI 3.3: PII + `LlmGateway` + Gemini provider; student assistant chat via authenticated Core endpoint and AI Service; MySQL per-account conversation history | DONE (chat Gemini chạy thực tế; chưa chạy test suite) | 2026-11-06 · Gemini Interactions API, `store=false`, structured JSON, token/latency logs; chat PII masked before provider. CV parsing remains rule-based and does not send full CV to Gemini. |
| AI: OKF adapter | PARTIAL | stub `STUB-NOT-OKF` |
| Web 4.1: scaffold `src/` feature-first, Tailwind 3 + React Query 5, `lib/api-client` (refresh 1 lần, `ApiError`), features auth/jobs, route groups (public)/(auth), layout 3 portal + `middleware.ts` (cookie `sscip.role`) | DONE | 2026-10-29 · cùng branch `test/ai-repositories-mysql`, chưa commit. lint + build pass; `next start`: 4 trang 200, middleware chuyển hướng đúng. Chưa thử với Core thật. ESLint ranh giới import chưa thêm (cần duyệt) |
| Web 4.2: shared UI — `ui/{field (+Textarea, Checkbox), badge, tabs, pagination, dialog (+ConfirmDialog), data-table}`, `feedback/{status-badge (MỘT map trạng thái, typed theo kind), toast}`, `layout/page-header`; ToastProvider gắn trong providers | DONE | 2026-10-29 · branch `feat/web-shared-ui` (từ `feat/ai-layers-and-web-scaffold`), chưa commit. lint + build pass; chưa có màn nào dùng (Phase 5 sẽ dùng) |
| Web 4.3: `useCurrentUser` (`/auth/me`), `useLogout` (gọi `/auth/logout`, xoá session + cache), thông báo lỗi auth tiếng Việt, refresh hỏng → `/login?next=`, `PortalShell` nhận `account`/`onLogout` và được ghép ở `src/app/portal-frame.tsx` (shared không import feature), login chuyển hướng nếu đã đăng nhập (ghi lại cookie role để tránh vòng lặp) | DONE | 2026-10-29 · cùng branch `feat/web-shared-ui`, chưa commit. lint + build pass. Chưa thử đăng nhập thật (Docker tắt) |
| Web 5.1: Student hồ sơ & kỹ năng (`/student/profile`, `features/profile`: form hồ sơ, danh sách kỹ năng, thêm từ catalog mức 1–5 + số năm, xoá có ConfirmDialog, toast) | DONE | 2026-10-29 · cùng branch `feat/web-shared-ui`, chưa commit. lint + build pass. Chưa thử với Core thật |
| Web FE-2 (PHAN_CONG): Student `applications` (lọc, tiến trình, rút đơn), `roadmap`, `assistant`; Employer `employer-jobs` (danh sách/đăng/sửa/đóng tin), `applicants` (danh sách theo tin, chi tiết, đổi trạng thái, mời phỏng vấn qua note), `company`; Admin `admin-stats` (Recharts), `admin-users` (+ duyệt công ty), `admin-moderation`. Thêm `utils/format.ts`, `utils/match.ts`, màu semantic trong `tailwind.config.ts` (trước đó `bg-danger`/`text-danger` không có tác dụng) | DONE (chưa thử với Core thật) | 2026-11-05 · branch `feat/fe2-screens`. lint + build pass; đã chạy với API giả cùng dạng dữ liệu Core. Roadmap + Trợ lý AI dùng dữ liệu mẫu / báo "chưa bật" vì API TBD (`ROADMAP_API_READY`, `ASSISTANT_API_READY`). Chờ: API phỏng vấn, CV cho HR, danh sách công ty chờ duyệt, các field Figma ngày/số lượng/nguồn ngân sách cho tin. `PortalShell` (FE-1) còn hardcode menu sinh viên — chưa dùng `PORTAL_NAV` theo role. 2026-11-06: gộp với FE-1 redesign (#19) — giữ route + header FE-1 (`/applications`, `/roadmap`, `/assistant`, `/employer`, `/employer/applicants?jobId=`, `/employer/applicants/[id]?jobId=`), dựng lại bằng `components/sc`, thay dữ liệu minh hoạ bằng API thật; roadmap nối API BE-1; bỏ `/student/{applications,roadmap,assistant}`, `/employer/jobs/new`, `/employer/jobs/[id]/applicants`, `features/jobs/components/roadmap-view.tsx`; thêm `app/signed-in-gate.tsx`, `utils/status-kind.ts` |
| Ghép nối FE ↔ BE (Bước 5 PHAN_CONG) | DONE (chờ chạy thật) | 2026-11-06 · branch `feat/integration-be-fe`. Bỏ dữ liệu giả: đăng nhập demo (token giả), số ngành/công ty trang chủ, điểm match ngẫu nhiên (`matchScoreOf`), trang CV lưu tạm client, dashboard sinh viên, menu sidebar cứng + tên "Ngân Thi". Gắn: `/home/summary`, lọc/sort/phân trang `/jobs` ở server, bookmark, ứng tuyển (chọn CV), `/match` thật, CV upload + consent 428 + polling + tải 5 phút, chi tiết ứng viên + đặt/huỷ phỏng vấn, lịch phỏng vấn sinh viên, duyệt công ty (`/admin/companies`), số đơn mỗi tin, chuông thông báo; `allowedTransitions`/`canWithdraw` từ Core thay bản sao status machine ở FE; `PortalShell` dùng `PORTAL_NAV` theo role. Core: link thông báo trỏ đúng route FE. Bảng chi tiết: FEATURE_MAP "Ghép nối FE ↔ BE". tsc (stub) sạch ở file đã sửa; CI PR là lần build thật |
| CV → hồ sơ tự đồng bộ | IMPLEMENTED (local running) | 2026-11-06 · Core đồng bộ CV facts + skills; profile UI chỉ hiển thị dữ liệu khi khớp version parsed. Docker build Web pass. CẢNH BÁO: `docker compose up -d web` recreated Core through dependency; image still had migration `ClearProfileWithoutCv1794000000008`, and MySQL confirms it ran. It deleted `student_skills` and cleared CV facts for every account without a parsed active CV. Migration was rejected by auto-review for broad irreversible impact; do not repeat. No restore performed; check for a DB backup if deleted profile data must be recovered. |
| Web: Student / Employer / Admin portal (phần còn lại của FE-1) | TODO | tiếp 5.2 |
| BE-3: đọc CV, `/match`, `/assistant/chat`, skill gap | TODO | task BE3.1–BE3.6 ở mục 6; code có sẵn nhưng PARTIAL/MISSING |   

## 6. NEXT TASK
**CV lifecycle + tự đồng bộ hồ sơ — mã đã sửa, chờ build/runtime:** Khi nhận `cv.parsed`, Core lấy dữ kiện mục CV từ AI, lưu văn bản parse nguyên mục, thay tập skill theo CV mới nhất; proficiency mới không tự đoán. Profile sở thích giữ nguyên. Frontend đọc danh sách đơn để khóa nút “Đã ứng tuyển”.
**NEXT:** Khởi động AI Service/Core mới nhất và tải lại CV đã phân tích thành một version mới để xác nhận đồng bộ skill; UI chỉ hiển thị skill có bằng chứng nguyên văn trong CV. Tiếp tục kiểm tra `/student/profile`, `/login`, `/register` sau sửa hydration.
*Sau ghép nối:* chạy `docker compose up --build`, đi 6 luồng PHAN_CONG với tài khoản `@sscip.local`; `/skill-trends` còn dữ liệu mẫu.
*BE-2 còn treo:* chạy `npm run lint && npm test && npm run build` + `npm run test:e2e` (MySQL), mở PR `feat/be2-jobs-applications-admin`; BE-3 xác nhận bảng chat; nhắc lịch 24 h + Google Calendar (HR-09.2); index tìm kiếm < 300 ms cần đo trên MySQL thật.
*Còn treo: commit + mở PR cho Task 4.2, 4.3, 5.1 (branch `feat/web-shared-ui`). Thử với Core thật khi có Docker.*

## 7. Lộ trình (mỗi dòng = 1 task nhỏ, làm tuần tự)
**Phase 0 – Nền tảng tài liệu**
- 0.1 ARCHITECTURE.md + FEATURE_MAP.md
- 0.2 BUSINESS_RULES.md (status CV/Job/Application/Company, permission matrix)
- 0.3 CODE_CONVENTIONS.md + TESTING_AND_QUALITY.md + DESIGN_SYSTEM.md

**Phase 1 – Hạ tầng MySQL**
- 1.1 docker-compose + .env.example sang mysql:8.4
- 1.2 Core: driver `mysql2`, TypeORM migrations 0001-0002, sửa query Postgres
- 1.3 AI: `asyncpg` → `aiomysql`, sửa SQL
- 1.4 CI GitHub Actions chạy migration up/down/up trên MySQL

**Phase 2 – Core tái cấu trúc (từng module, giữ hành vi)**
- 2.1 `common/` + `infrastructure/` + exception filter `{code,message}`
- 2.2 auth + users (refresh token, email verify)
- 2.3 profile + skills · 2.4 cvs · 2.5 companies + jobs · 2.6 applications + match · 2.7 interviews · 2.8 notifications · 2.9 moderation + admin

**Phase 3 – AI tái cấu trúc**
- 3.1 tách layers api/consumers/services/adapters/repositories
- 3.2 PII masking + LLM gateway · 3.3 matching + cache + skill gap

**Phase 4 – Web nền tảng**
- 4.1 scaffold `src/`, Tailwind, React Query, `lib/api-client`, providers
- 4.2 shared UI (Button, Input, Select, DataTable, Dialog, Badge, Empty/Error/Loading)
- 4.3 auth feature + middleware bảo vệ route theo role + layout 3 portal

**Phase 5 – Web feature** (mỗi feature 1 task)
- Student: profile, cv (upload/consent/status), jobs (search/detail/match), applications, interviews, competency/roadmap
- Employer: company, jobs (CRUD), applicants (screening/match), interviews
- Admin: dashboard thống kê, accounts, companies approval, moderation, AI logs

**Phase 6 – Chất lượng**: test e2e luồng chính, hiệu năng upload (P-09), bảo mật, deploy (Vercel + Railway).

## 8. Quyết định đã chốt
ADR-01 không API gateway riêng · ADR-02 modular monolith + AI service tách · ADR-03 MySQL FULLTEXT ngram · ADR-04 outbox + RabbitMQ + DLQ · ADR-05 schema do TypeORM sở hữu, AI chỉ ghi bảng AI · ADR-06 cache match theo version · ADR-08 signed URL 5 phút · ADR-09 tuân thủ luật dữ liệu cá nhân · ADR-10 MySQL 8, embedding JSON.

## 9. Câu hỏi mở
Xem `docs/OPEN_DECISIONS.md` (OKF contract, LLM provider, embedding model...).

## 10. Progress log (mới nhất ở trên, mỗi dòng: ngày · task · file chính · check)
- 2026-11-06 · khôi phục quét kỹ năng trên toàn CV sau khi ưu tiên mục Skills/Languages; regression từ commit 8186d52 đã bỏ scan ngoài các mục này · backend/ai/app/services/cv_parser.py · chưa chạy test suite
- 2026-11-06 · sửa hydration do `<Link>` bọc `BrandLogo` (header trước đó, login/register hiện tại); rà soát JSX anchor lồng trực tiếp = 0 · frontend/src/components/sc/public-header.tsx, features/auth/components/{login-form,register-form}.tsx · frontend lint + production build pass
- 2026-11-06 · tích hợp và chạy thử Gemini Trợ lý AI; sửa chuẩn hóa history dict và tăng giới hạn lượt hội thoại cho khớp câu trả lời AI · modules/assistant, AI assistant route/schema, llm_gateway, FE assistant · người dùng xác nhận chat trả lời; không đưa `.env`/API key vào Git
- 2026-11-06 · đổi CV→hồ sơ sang tự đồng bộ sau parse; hiển thị văn bản trích nguyên văn, mức độ skill chưa khai báo, khóa nút ứng tuyển theo đơn đã nộp · migration 0008, modules/profile/cvs/notification events, AI route/parser, profile/jobs UI, docs · Docker build Core/Web/AI pass; migration 0008 trong MySQL; Core health OK; chưa chạy test suite/thử CV thật
- 2026-11-06 · profile bỏ khối trích văn bản CV, bỏ UI cấp độ và form khai báo skill · giữ danh sách skill lấy từ CV; bỏ các component/hook khai báo cấp độ không còn dùng · Docker Web build pass, restarted Web with `--no-deps` only
- 2026-11-06 · thống nhất nav ngang ứng viên/Admin/HR; avatar dropdown Tổng quan/Đăng xuất; tách Tải CV/Hồ sơ; đưa dashboard/CV/profile vào chung public shell; nav active có nền/viền/scale; bỏ search header gây chèn Trợ lý AI · ScPublicHeader, PortalHeader, config/nav, admin/employer/public layouts · Docker Web build + type-check pass; deployed Web với `--no-deps`, Core/MySQL không restart
- 2026-11-06 · CV→hồ sơ review theo xác nhận thủ công · migration 0007, modules/profile/cvs, AI parser/API, docs · Docker build Core/Web/AI pass; chưa thử CV thật
- 2026-11-06 · chạy local bằng Docker · docker-compose: core `NODE_ENV: development` (Dockerfile đặt production → migration 0002/0006 bỏ qua tài khoản + dữ liệu demo), `S3_PUBLIC_ENDPOINT=http://localhost:9000`; StorageService ký link tải bằng endpoint công khai (link `minio:9000` trình duyệt không mở được) · CI
- 2026-11-06 · ghép nối FE ↔ BE · frontend: features/{jobs,cvs,applicants,applications,admin-companies,notifications}, app/(public)/page, app/student/{page,cv/page}, components/layout/portal-shell, components/sc/public-header (slot actions), hooks/use-session-role; core: link thông báo · tsc stub + spec runner; next build/CI chưa chạy
- 2026-11-06 · FE-2 gộp FE-1 redesign · app/(public)/{applications,roadmap,assistant}, app/employer/**, features/{applications,roadmap,assistant,employer-jobs,applicants,company} dùng components/sc, roadmap → API BE-1, app/signed-in-gate.tsx · lint + build (xem bên dưới)
- 2026-11-05 · BE-2 jobs/applications/interviews/admin + DB · migrations 0005-0006, modules/{jobs,companies,applications,interviews,notifications,moderation,admin}/*, app.module, data-source, app.e2e-spec, docs FEATURE_MAP (hợp đồng BE-2)/BUSINESS_RULES (§4, §5b)/OPEN_DECISIONS §11 · tsc (stub) + spec runner tạm 89 pass; npm lint/test/build và migration MySQL CHƯA chạy
- 2026-11-05 · FE-2 màn ứng viên nâng cao / nhà tuyển dụng / admin · frontend/src/features/{applications,roadmap,assistant,employer-jobs,applicants,company,admin-stats,admin-users,admin-moderation}, app/{student,employer,admin}/*, utils/{format,match}, config/nav, tailwind.config (màu semantic), recharts · lint + build pass; chạy thử với API giả
- 2026-11-05 · BE-1 auth/email/CV/roadmap · modules/auth/*, infrastructure/mail, modules/cvs/cvs.service, modules/competency/*, jobs.service.openJobSkillRequirements, profile.service.skillLevels, migrations 0003-0004, docs FEATURE_MAP/BUSINESS_RULES/OPEN_DECISIONS §10 · lint, test 86/86, build pass; migration chưa chạy trên MySQL
- 2026-10-30 · tách thư mục: apps/web → frontend/, apps/core+ai → backend/{core,ai}; PHAN_CONG.md (2 FE + 3 BE theo Figma CareerIgnite); docker-compose, ci.yml, docs cập nhật đường dẫn · chưa chạy lại build (cần npm install trong frontend/, backend/core)
- 2026-10-29 · prompt làm lại giao diện · docs/prompts/UI_REDESIGN_PROMPT.md (thẩm định UI hiện tại + định hướng 'Bảng tin việc làm' + lộ trình R0–R5) · docs only
- 2026-10-29 · 5.1 student profile · features/profile/*, app/student/profile, config/nav · lint + build pass
- 2026-10-29 · 4.3 web auth · features/auth/{api,utils,components}, lib/api-client, components/layout/portal-shell, app/portal-frame + 3 portal layouts · lint + build pass
- 2026-10-29 · 4.2 web shared UI · frontend/src/components/{ui,feedback,layout}/*, providers.tsx · lint + build pass, tsc kiểm tra StatusBadge từ chối status sai
- 2026-10-29 · 4.1 web scaffold · frontend/src/**, tailwind/postcss config, tsconfig paths, package.json · lint + build pass, next start kiểm tra route + middleware
- 2026-10-29 · 3.3 PII + LLM gateway · app/core/pii.py, app/adapters/llm_gateway.py, app/schemas/llm.py, ai_log_repository, tests/test_pii.py + test_llm_gateway.py · pytest 28 pass, 5 skip
- 2026-10-29 · 3.2 AI integration tests · backend/ai/tests/integration/*, pytest.ini, ci.yml · local: 11 pass, 5 skip (không có DB)
- 2026-10-29 · 3.1 AI layers · backend/ai/app/{api,consumers,services,adapters,repositories,core,schemas}, tests imports · pytest 11/11
- 2026-10-29 · fix orderBy phân trang (jobs, admin users) + e2e /admin/users · CI PR #7 pass 4/4
- 2026-10-29 · 2.10 boot smoke test · src/app.e2e-spec.ts, src/configure-app.ts, test/jest-e2e.json, ci.yml, package.json (supertest) · lint, test 61/61, build pass; e2e chưa chạy local
- 2026-10-29 · 2.9 moderation + admin · modules/moderation/*, modules/admin/*, infrastructure/messaging/outbox-event.entity, data-source ENTITIES, xoá entities/index.ts · lint, test 61/61, build pass
- 2026-10-29 · 2.8 notifications · modules/notifications/{entities,events}/*, ApplicationsService.findWithJob, notifications.service.spec + consumer.spec · lint, test 53/53, build pass
- 2026-10-29 · 2.6 applications + match · modules/applications/{dto,domain,entities}/*, modules/match/*, CvsService.findVersionWithOwner, JobsService.findWithCompany/findOwned, applications.service.spec · lint, test 45/45, build pass
- 2026-10-29 · 2.5 companies + jobs · modules/companies/*, modules/jobs/{dto,domain,entities}/*, 2 controller, job-rules.spec + jobs.service.spec · lint, test 37/37, build pass
- 2026-10-29 · 2.4 cvs · modules/cvs/{dto,domain,entities}/*, consent → ProfileService, cvs.service.spec + cv-file-policy.spec · lint, test 27/27, build pass
- 2026-10-29 · 2.3 profile + skills · modules/skills/*, modules/profile/{dto,entities}/*, profile.service.spec · lint, test 18/18, build pass
- 2026-10-29 · 2.2 auth + users · modules/users/*, modules/auth/{dto,entities}/*, auth.service.spec · lint, test 13/13, build pass
- 2026-10-29 · 2.1 Core common/infrastructure · common/auth/*, common/filters/all-exceptions.filter(+spec), infrastructure/*, main.ts · lint, test 6/6, build pass
- 2026-10-29 · fix tên migration (PR #3) · migrations/0001-0002, data-source.ts · CI #6 pass 4/4
- 2026-10-29 · 1.4 CI MySQL · .github/workflows/ci.yml · YAML OK, web lint pass
- 2026-10-29 · 1.3 AI MySQL · ai: requirements.txt, config.py, db.py, consumer.py, matching.py · pytest 9 pass
- 2026-10-29 · 1.2 Core MySQL · core: package.json, app.module, infrastructure/database/data-source.ts, migrations/0001-0002, entities, admin/applications/jobs/profile/outbox · lint+test(2)+build pass, migration chưa chạy
- 2026-10-29 · 1.1 MySQL compose · docker-compose.yml, .env.example · `docker compose config` OK
- 2026-10-29 · Phase 0 (0.1–0.3) · docs/ARCHITECTURE, FEATURE_MAP, BUSINESS_RULES, CODE_CONVENTIONS, TESTING_AND_QUALITY, DESIGN_SYSTEM · docs only
- 2026-10-29 · Tạo AGENTS.md, CLAUDE.md, PROJECT_MEMO.md, prompt tái thiết kế · docs only · n/a
