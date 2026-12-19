# FEATURE_MAP.md — SSCIP

> Ánh xạ Route ↔ Web feature ↔ Core module ↔ Endpoint. Endpoint ghi **(có)** là đã tồn tại trong code; **TBD** là chưa có — phải thêm ở Core trước khi làm UI, không tự bịa ở FE.
> Prefix API: `/api/v1`. Mã story theo UserStory v1.1 — cột "Story" cần đối chiếu lại khi mở task (đánh dấu `?` nếu chưa chắc).

## Public / Auth
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/` | jobs (featured) | jobs | `GET /home/summary` (có), `GET /jobs` (có) |
| `/jobs` | jobs | jobs | `GET /jobs?q&field&sector&location&jobType&salaryMin&salaryMax&companyId&sort&page&size` (có) |
| `/jobs/[id]` | jobs (+ match, bookmarks ghép ở page) | jobs | `GET /jobs/:id` (có) |
| `/login` | auth | auth | `POST /auth/login` (có) |
| `/register` | auth | auth | `POST /auth/register` (có) — body thêm `companyName?` cho BUSINESS; BUSINESS → `PENDING` |
| — | auth | auth | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` (có, thêm `emailVerifiedAt`); `POST /auth/verify-email`, `POST /auth/resend-verification` (có) — trang web `/verify-email?token=` TBD (FE-1) |

## Student Portal (`/student`, role STUDENT)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/student/dashboard` | ghép ở app (applications, match, notifications) | — | dùng endpoint các feature |
| `/student/profile` | profile, skills, cvs (tự đồng bộ dữ kiện CV sau parse) | profile, cvs → AI | `GET/PUT /students/me/profile`, `GET /skills`, `PUT/DELETE /students/me/skills/:skillId`; sự kiện `cv.parsed` đồng bộ mục CV nguyên văn và skills có trong CV vào hồ sơ |
| `/student/cv` | cvs | cvs | `GET/POST /cvs`, `PATCH/DELETE /cvs/:cvId`, `POST /cvs/consent`, `DELETE /cvs/consent` (rút lại đồng ý), `POST /cvs/:cvId/versions` (202, tối đa 30/giờ), `GET /cvs/:cvId/versions/:versionId` (có) |
| `/student/jobs` | jobs, bookmarks | jobs | `GET /students/me/bookmarks`, `POST/DELETE /jobs/:id/bookmark` (có) |
| `/student/jobs/[id]` | jobs + match + applications (ghép ở page) | match, applications | `GET /match?...` (có), `POST /applications` (có) |
| `/applications` (header FE-1, cần đăng nhập STUDENT) | applications | applications | `GET /applications/me` (có `canWithdraw`), `POST /applications/:id/withdraw` (có) |
| `/applications` → mục "Lịch phỏng vấn" | applications | interviews | `GET /students/me/interviews` (có) — không có route riêng `/student/interviews` |
| `/roadmap` (header FE-1, cần đăng nhập STUDENT) | roadmap | competency → AI (kế hoạch học) | `GET /students/me/roadmap?jobId`, `PUT /students/me/roadmap/skills/:id/progress`, `GET /students/me/roadmap/skills/:id/plan` (có) — xem hợp đồng bên dưới |
| `/assessments`, `/assessments/[attemptId]` (cần đăng nhập STUDENT) | assessments (badge level dùng chung `components/sc/skill-level-badge`) | competency | `GET /students/me/skill-levels`, `POST/GET /students/me/assessments`, `GET /students/me/assessments/:id`, `POST /students/me/assessments/:id/submit` (có) — xem hợp đồng bên dưới |
| `/assistant` (header FE-1, cần đăng nhập STUDENT) | assistant | assistant → AI Service | `POST /assistant/chat` (có, chỉ STUDENT; chat lưu theo tài khoản, Gemini qua AI Gateway, PII được che trước khi gửi provider) |
| `/student/notifications` | notifications | notifications | `GET /notifications?unread`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` (có) |

## Employer Portal (`/employer`, role BUSINESS — xem BUSINESS_RULES §1)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/employer/company` | company | companies (hiện ở jobs.ts) | `GET/PUT /companies/me` (có) |
| `/employer` (Dashboard) | employer-dashboard | applications | `GET /companies/me/dashboard?days=7\|30\|90` (2026-11-27) |
| `/employer/jobs` (bảng tin), `/employer/jobs/new[?from=id]`, `/employer/jobs/[id]/edit` (wizard 7 bước) | employer-jobs | jobs | `GET/POST /companies/me/jobs` (có `applicationCount`, `newApplicationCount`), `PUT /companies/me/jobs/:id`, `POST /companies/me/jobs/:id/close` (có) |
| `/employer/applicants[?jobId&status]` (ATS Kanban + bảng), `/employer/applicants/[applicationId]?jobId` | applicants | applications | `GET /companies/me/applications` (2026-11-27), `GET /companies/me/jobs/:jobId/applications`, `GET /companies/me/applications/:id`, `PATCH /applications/:id/status` (có) |
| `/employer/ranking?jobId` | applicants | talent | `GET /companies/me/jobs/:id/ranking` (2026-11-27) |
| `/employer/interviews` | interviews | interviews | `POST /companies/me/applications/:applicationId/interviews`, `GET /companies/me/interviews`, `PATCH /companies/me/interviews/:id`, `POST /companies/me/interviews/:id/cancel`, `POST /companies/me/interviews/:id/complete` (có) |
| `/employer/notifications` | notifications | notifications | như trên |

## Admin Panel (`/admin`, role ADMIN)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/admin/dashboard` | admin-stats | admin | `GET /admin/stats?days` (có) |
| `/admin/users` | admin-users | admin | `GET /admin/users`, `PATCH /admin/users/:id/status` (có) |
| `/admin/companies` | admin-moderation | moderation | `GET /admin/companies?status&q&page&size`, `PATCH /admin/companies/:id/verification` (có) |
| `/admin/moderation` | admin-moderation | admin → moderation | `GET /admin/jobs/pending`, `PATCH /admin/jobs/:id/moderation` (có) |
| `/admin/ai-logs` | ai-logs | admin | `GET /admin/ai-logs` (có) |

## Khái niệm phụ (không thành feature top-level)
CV version, job skill, application status history, match breakdown, outbox event, refresh token, moderation record.

## Hợp đồng API — BE-1 (2026-11-05)

### Xác thực email (ST-22)
- `POST /auth/register` → `201 { "id": "uuid", "status": "ACTIVE" | "PENDING", "emailVerified": false }`. Gửi email chứa link `${APP_WEB_URL}/verify-email?token=...` (hiệu lực 24 h).
- `POST /auth/verify-email` `{ "token": "..." }` → `204`; link sai / đã dùng / hết hạn → `400 { code, message: "Verification link is invalid or has expired" }`.
- `POST /auth/resend-verification` `{ "email": "..." }` → luôn `204` (không lộ email nào đã đăng ký); link cũ bị vô hiệu.
- `POST /auth/login`: email chưa xác thực → `403 "Email is not verified"` (xét trước `PENDING`; mặc định bật, `REQUIRE_EMAIL_VERIFICATION=false` để tắt). Trả `{accessToken, role}`; refresh token đặt vào cookie httpOnly `sc_refresh`. Script không có cookie gửi header `x-refresh-token-transport: body` để nhận `refreshToken` trong JSON.
- `POST /auth/refresh`, `POST /auth/logout`: đọc refresh token từ cookie (hoặc body cho script).

### Lộ trình học (ST-12, module `competency`, v2 — 2026-11-12)
Lộ trình **tính lại mỗi lần đọc** từ CV hiện tại (version đã đồng bộ vào hồ sơ), level đã đánh giá và kỹ năng tin đang mở yêu cầu; không lưu item. Chỉ lưu tiến độ học (`learning_progress`) và kế hoạch học AI (`skill_learning_plans`).
`GET /students/me/roadmap?jobId=<uuid tuỳ chọn>` (tin không mở → 404):
```json
{
  "title": "Lộ trình theo các việc làm đang mở", "jobId": null, "hasCv": true, "cvVersionId": "uuid", "jobCount": 20,
  "summary": { "needsAssessment": 2, "toLearn": 5, "achieved": 1, "inProgress": 1, "ready": 0 },
  "totalWeeks": 12,
  "items": [{
    "skillId": 5, "skillName": "Docker", "state": "NEEDS_ASSESSMENT" | "TO_LEARN" | "ACHIEVED", "inCv": true,
    "level": { "status": "NOT_ASSESSED", "source": "CV_DETECTED", "value": null, "confidence": null, "assessedAt": null, "attemptId": null },
    "targetLevel": 3, "targetLevelSource": "JOB_REQUIREMENT" | "ESTIMATED_DEFAULT",
    "required": true, "demandCount": 4, "jobTitles": ["IT Support"], "reason": "Cần cho: IT Support, DevOps",
    "priority": 1, "progress": "NOT_STARTED" | "IN_PROGRESS" | "READY",
    "nextAction": "ASSESS" | "START" | "CONTINUE" | "REASSESS" | "NONE", "assessmentAvailable": true,
    "estimatedHours": 30, "weekFrom": 1, "weekTo": 3
  }]
}
```
- `state`: `NEEDS_ASSESSMENT` = có trong CV hiện tại nhưng chưa có kết quả đánh giá (kể cả mức tự khai/cũ); `TO_LEARN` = không có trong CV hoặc đánh giá dưới mục tiêu; `ACHIEVED` = bài đánh giá đạt mục tiêu. Thứ tự: cần đánh giá → cần học (theo `priority`, `demandCount`) → đã đạt. Tuần học chỉ tính cho `TO_LEARN`.
- Chỉ tính bài đánh giá và tiến độ **từ lúc tạo CV hiện tại**; CV đã xoá/CV trước không ảnh hưởng.
- `PUT /students/me/roadmap/skills/:skillId/progress` `{ "status": "NOT_STARTED" | "IN_PROGRESS" | "READY" }` → `{ skillId, status }`. Không đổi level; `READY` → `nextAction = REASSESS`.
- `GET /students/me/roadmap/skills/:skillId/plan?targetLevel=1..5` → `{ skillId, targetLevel, summary, objectives[], steps[{title, detail, hours}], practiceProject{title, description, acceptanceCriteria[]}, resources[{type, name}], selfCheck[], generatedBy, aiGenerated }`. Chưa có kế hoạch → `202 { status: 'PREPARING', jobId }` (Core ghi `ai_jobs` + sự kiện `learning.plan.requested`; AI trả `learning.plan.generated` → Core lưu, dùng chung); FE hỏi lại mỗi 5 s. Lỗi trong 2 phút gần nhất → `503` kèm lý do (không gọi lại AI ngay). Từ 2026-11-20 (CV_PIPELINE_PLAN P3). Không có đường link trong tài nguyên (chỉ loại + tên).
- Đã bỏ: `POST /students/me/roadmap/refresh`, `PUT /students/me/roadmap/items/:id` (bảng `skill_roadmaps`, `skill_roadmap_items` giữ nguyên, không còn dùng).

### Thông tin từ CV trên hồ sơ (module `cvs` → AI)
`GET /students/me/cv-highlights` → `{ "cvVersionId": "uuid" | null, "status": "READY" | "PENDING" | "FAILED" | "SKIPPED" | null, "highlights": { "source": "AI" | "RULES", "summary", "gpa", "education": [{school, degree, period, gpa}], "experience": [{role, organization, period, highlights[]}], "projects": [{name, role, period, technologies[], description}], "achievements": [], "certifications": [{name, issuer, year}], "activities": [], "languages": [] } | null }`.
- Luôn là CV đang đồng bộ trong hồ sơ; xoá CV → `cvVersionId: null`. CV mới = version mới = thông tin mới.
- Core gọi `POST /internal/ai/cv-versions/:id/highlights` `{ fullName }` (chỉ để che tên). AI không gửi mục đầu CV (tên, liên hệ), che PII, cache kết quả AI trong `cv_versions.parsed_data.highlights`; AI lỗi/tắt → trích theo dòng (`source: RULES`, không cache).

### Trợ lý AI đọc CV hiện tại
`POST /assistant/chat` không đổi hợp đồng. Mỗi tin nhắn Core dựng ngữ cảnh từ CV hiện tại (thông tin CV, kỹ năng + mức đã đánh giá) và 5 tin đang mở khớp nhất (`assistant/domain/student-context.ts`: kỹ năng bắt buộc tính gấp đôi), gửi kèm `context`, `fullName` tới `/internal/ai/chat` (prompt `assistant-chat@2`). Trợ lý chỉ gợi ý việc làm trong danh sách đó; không có CV thì đề nghị tải CV.

### Đánh giá kỹ năng (module `competency`, migration 0010–0012)
Role STUDENT; mọi dữ liệu lọc theo người đăng nhập, attempt của người khác → `404`.
- `assessmentAvailable` = `true` cho mọi skill khi bật tạo đề bằng AI (mặc định).
- `GET /students/me/skill-levels` → `{ "cvVersionId", "skills": [{ "skillId", "skillName", "level": {…như trên}, "assessmentAvailable" }] }` — **chỉ kỹ năng của CV hiện tại**; level đánh giá chỉ tính bài làm từ lúc tạo CV hiện tại.
- `POST /students/me/assessments` `{ "skillId": 5 }` → `201` attempt `IN_PROGRESS` kèm câu hỏi (không có đáp án) và `bankOrigin` (`CURATED` | `AI_GENERATED`), `bankReviewed`. Đang có attempt chưa hết giờ → trả attempt đó. Skill chưa có rubric → `202 { status: 'PREPARING', jobId }`: Core ghi `ai_jobs` + sự kiện `assessment.bank.requested`, AI soạn + lọc chéo rồi trả `assessment.bank.generated`, Core lưu rubric `AI_GENERATED`; FE gọi lại mỗi 5 s cho tới khi có attempt. AI tắt/lỗi gần đây (2 phút) → `503` kèm lý do; khi `ASSESSMENT_AI_GENERATION=false` → `422`. Quá `max_attempts_per_day` trong 24 giờ → `429`.
- `GET /students/me/assessments/:attemptId` → attempt. Khi `GRADED`: `result` (`ASSESSED` | `INSUFFICIENT_DATA`), `score` 0–1, `assessedLevel` 0–5 hoặc null, `confidence` 0–1, `breakdown { answeredRatio, competencies[], levels[], levelRule }`, mỗi câu có `yourAnswer`, `correct` — **không trả đáp án đúng**.
- `POST /students/me/assessments/:attemptId/submit` `{ "answers": [{ "questionId": 101, "answer": "B" | null }] }` → `200` attempt đã chấm. Gửi lại khi đã `GRADED` → trả kết quả cũ (idempotent). Quá hạn (+2 phút) → `409`, attempt chuyển `EXPIRED`. Câu không thuộc attempt / trùng → `400`.
- `GET /students/me/assessments?skillId=` → lịch sử (mới nhất trước, tối đa 50).
- Route web: `/assessments` (danh sách kỹ năng + lịch sử, `?skill=<id>` đưa kỹ năng đó lên đầu), `/assessments/[attemptId]` (làm bài / kết quả).

### CV
`GET /cvs` và `GET /cvs/:cvId/versions/:versionId` **không còn trả `storageKey`** (đường dẫn thật trong bucket); chỉ `downloadUrl` ký 5 phút.
- Mỗi sinh viên có tối đa một CV đang hoạt động. `POST /cvs` trả `409` nếu đã có; cập nhật tệp bằng `POST /cvs/:cvId/versions` để giữ lịch sử phiên bản.
- `PATCH /cvs/:cvId` `{ "name": "CV Frontend" }` đổi tên CV của chính chủ sở hữu. `DELETE /cvs/:cvId` trả `204` và soft-delete CV; các version được giữ để bảo toàn đơn ứng tuyển đã tham chiếu. Version của CV đã xóa không được dùng cho match/ứng tuyển mới.
- `GET /cvs/:cvId/versions/:versionId/extracted-skills` yêu cầu phiên bản thuộc CV của sinh viên hiện tại; Core gọi AI Service nội bộ và trả kỹ năng chuẩn hóa cùng dòng bằng chứng từ CV.
- `GET /internal/ai/cv-versions/:versionId/profile-data` (chỉ nội bộ) trả các mục văn bản đã parse, không trả toàn bộ raw text. Sau sự kiện `cv.parsed`, Core lưu `cv_facts`, `cv_source_version_id` và thay skills trong hồ sơ theo CV đó; proficiency không được CV nêu thì để null.
- `POST /cvs/:cvId/versions/:versionId/apply-skills` body `{ "skills": [{ "skillId": 3, "proficiency": 3, "years": 1.5 }] }`. Chỉ nhận skillId xuất hiện trong bản CV đã phân tích. Trong transaction, Core thay toàn bộ tập `student_skills` bằng danh sách sinh viên đã xem/chọn; mỗi row lưu `source_cv_version_id`. Không có kỹ năng được chọn nghĩa là làm rỗng danh sách sau xác nhận rõ ràng. Cấp độ và năm kinh nghiệm do sinh viên khai báo, AI không suy đoán.

### Xử lý CV nền & bảo mật dữ liệu ứng viên (2026-11-20, `docs/CV_PIPELINE_PLAN.md`)
- `GET /students/me/cv-highlights`: chỉ đọc; bản AI được tạo nền sau khi đọc CV. `status: PENDING` → trả bản trích theo dòng (từ bản đã che) và FE hỏi lại mỗi 5 s.
- `GET /cvs/access-log` (STUDENT) → `[{ at, versionNo, cvName, jobTitle, companyName }]`: các lần nhà tuyển dụng mở CV qua đơn ứng tuyển (tối đa 50). Link tải CV (sinh viên và HR) ghi vào `cv_access_logs`; CV đã quá hạn lưu → `downloadUrl: null`.
- Upload DOCX: kiểm tra cấu trúc ZIP (phải có `word/document.xml`, ≤ 2000 phần, giải nén ≤ 50 MB) → `415` kèm lý do tiếng Việt.
- `GET /admin/ai-logs` thêm `p50LatencyMs`, `p95LatencyMs`, `avgQueueMs`.
- Sự kiện (topic `sscip.events`): `cv.uploaded` → AI (`ai.cv-uploaded`); AI phát `cv.parsed`, `cv.enrich.requested` (→ `ai.cv-enrich`), `cv.enriched`; Core phát `assessment.bank.requested` / `learning.plan.requested` (→ `ai.assessment-bank` / `ai.learning-plan`); AI trả `assessment.bank.generated`, `learning.plan.generated`, `ai.job.failed` (→ `core.*`); Core phát `cv.purged` (→ `ai.cv-purged`). Mọi sự kiện có `occurredAt`. Lỗi tạm thời: thử lại sau 30 s, 2 phút, 10 phút (hàng đợi `<queue>.retry.<n>s`) rồi vào `.dlq`.

## Hợp đồng API — BE-2 (2026-11-05)

Lỗi luôn là `{ code, message }`. Tiền tố `/api/v1`. Dữ liệu mẫu: migration `0006` (xem PHAN_CONG BE-2).

### Trang chủ (public)
`GET /home/summary` →
```json
{ "totalJobs": 20,
  "fields": [{ "field": "Công nghệ thông tin", "jobCount": 8 }],
  "sectors": [{ "sector": "Công nghệ thông tin", "jobCount": 302 }, { "sector": "Luật - Pháp lý", "jobCount": 10 }],
  "topCompanies": [{ "id": "uuid", "name": "Sao Việt Software", "logoUrl": "https://...", "industry": "...", "location": "Đà Nẵng", "openJobs": 5 }] }
```
Chỉ đếm tin `PUBLISHED` chưa hết hạn; TOP = công ty `VERIFIED`, nhiều tin đang mở nhất (8 công ty).

### Việc làm (public)
`GET /match/recommended` chỉ xếp hạng tin **cùng ngành với CV** (ADR-0008) và trả thêm `sectors[]`, `sectorSource` (`CV` | `PROFILE` | null; rỗng = chưa xác định ngành, không gợi ý). Trả thêm `adjacent[]` ("Cùng lĩnh vực, cần học thêm": tin cùng lĩnh vực ngoài top 10, điểm OKF giữ nguyên, kèm `sharedDomains`, `missingRequired`; quy tắc ở `backend/ai/app/services/adjacent.py`, docs/demo-data/README.md §5).

`GET /jobs` — tham số (tất cả tuỳ chọn): `q` (FULLTEXT tiêu đề/mô tả/yêu cầu), `field` (ngành, khớp đúng), `sector` (nhóm ngành ADR-0008: mọi ngành thuộc nhóm qua `job_field_sectors`), `location` (chứa), `jobType` (`INTERNSHIP|FRESHER|PART_TIME|JUNIOR|MIDDLE|SENIOR`, migration 0022), `salaryMin` (tin có `salaryMax ≥ salaryMin`; tin không ghi lương bị loại), `salaryMax` (tin có `salaryMin ≤ salaryMax`), `companyId`, `sort` (`newest` mặc định | `salary`), `page` (1), `size` (20, ≤ 50) → `{ items: Job[] (kèm company), total, page, size }`.
`GET /jobs/:id` → job + `company` + `skills[{ skillId, requirement, minProficiency, skill{ canonicalName } }]`; tin không mở → 404.

### Ứng tuyển (STUDENT)
- `POST /applications` `{ jobId, cvVersionId, coverLetter? }` → 201 application. 404 job không có · 422 job không mở · 403 CV không phải của mình · 409 đã nộp.
- `GET /applications/me` → mỗi đơn có `job{ company }`, `history[]`, **`canWithdraw`** (FE dùng để hiện nút Rút đơn).
- `POST /applications/:id/withdraw` → 204; chỉ `SUBMITTED | UNDER_REVIEW` (422). Rút đơn huỷ lịch phỏng vấn sắp tới.

### Nhà tuyển dụng (BUSINESS)
- `GET/PUT /companies/me` — `PUT` body `{ name, industry?, sizeRange?, location?, website?, description?, logoUrl? }`.
- `GET /companies/me/jobs` → mỗi tin thêm `applicationCount` (không tính `WITHDRAWN`) và `newApplicationCount` (`SUBMITTED`).
- `GET /companies/me/jobs/:jobId/applications?sort=matchScore|appliedAt&minScore&status` → mỗi ứng viên có `fullName`, `email`, `matchScore`, **`allowedTransitions`**.
- `GET /companies/me/applications/:id` (Chi tiết ứng viên) →
```json
{ "id": "uuid", "status": "UNDER_REVIEW", "matchScore": 82, "job": { "...": "..." },
  "candidate": { "id": "uuid", "fullName": "...", "email": "...", "phone": null },
  "profile": { "headline": "...", "field": "...", "location": "...", "summary": "...", "skills": [{ "id": 1, "name": "React", "proficiency": 3, "years": null }] },
  "cv": { "versionId": "uuid", "name": "CV IT", "versionNo": 2, "parseStatus": "PARSED", "downloadUrl": "signed, 5 phút" },
  "history": [{ "fromStatus": null, "toStatus": "SUBMITTED", "changedAt": "..." }],
  "allowedTransitions": ["INTERVIEW", "ACCEPTED", "REJECTED"], "scoreLabel": "AI recommendation" }
```
  Đơn `WITHDRAWN` hoặc của công ty khác → 404 / 403.
- `PATCH /applications/:id/status` `{ toStatus: UNDER_REVIEW|INTERVIEW|ACCEPTED|REJECTED, note? }` — chỉ qua status machine (422); đổi đồng thời → 409. Sang `ACCEPTED/REJECTED` thì lịch phỏng vấn sắp tới bị huỷ.

### Phỏng vấn (HR-09)
- `POST /companies/me/applications/:applicationId/interviews` `{ scheduledAt (ISO, tương lai), durationMin? (15–480, mặc định 30), mode: ONLINE|ONSITE, locationOrLink, note? }` → 201 interview `SCHEDULED`. Đơn `UNDER_REVIEW` được chuyển sang `INTERVIEW` qua status machine trước; trạng thái khác → 422; đã có lịch chưa diễn ra → 409 (dùng đổi lịch).
- `GET /companies/me/interviews?applicationId&from&to` → interview + `application{ job }` + `candidateName`, sớm nhất trước.
- `PATCH /companies/me/interviews/:id` `{ scheduledAt, durationMin?, mode?, locationOrLink?, note? }` → `RESCHEDULED`.
- `POST /companies/me/interviews/:id/cancel` `{ reason? }` → 204 `CANCELLED`. `POST /companies/me/interviews/:id/complete` → `DONE` (chỉ khi đã tới giờ).
- `GET /students/me/interviews` (STUDENT) → `[{ id, scheduledAt, durationMin, mode, locationOrLink, note, status, cancelReason, application{ id, status }, job{ id, title }, company{ id, name, logoUrl } }]`.
- Mỗi lần tạo / đổi / huỷ → ứng viên nhận thông báo `INTERVIEW` (link `/applications`).

### Thông báo
`GET /notifications/unread-count` → `{ "unread": 3 }` · `POST /notifications/read-all` → 204. Đơn đổi trạng thái → thông báo `APPLICATION_STATUS` cho ứng viên (qua outbox → RabbitMQ).

### Admin (ADMIN)
- `GET /admin/stats?days=30` (7–90) → các khoá cũ (`students, businesses, publishedJobs, pendingJobs, applications, cvUploads`) + `pendingCompanies, verifiedCompanies, lockedUsers, upcomingInterviews`, `applicationsByStatus[{ status, total }]`, `jobsByField[{ field, total }]` (top 10), `daily[{ day: "YYYY-MM-DD", newUsers, newApplications }]` (đủ `days` ngày, ngày trống = 0) cho Recharts.
- `GET /admin/companies?status=PENDING|VERIFIED|REJECTED&q&page&size` → `{ items: [company + ownerEmail, ownerName, ownerStatus], total, page, size }`.
- `PATCH /admin/companies/:id/verification` `{ action: APPROVE|REJECT, reason (bắt buộc khi REJECT) }` → `APPROVE`: công ty `VERIFIED` + tài khoản chủ `PENDING → ACTIVE`; `REJECT`: công ty `REJECTED`, tài khoản giữ `PENDING`. Chỉ công ty `PENDING` (422). Có moderation record + thông báo.
- Khoá/mở tài khoản `PATCH /admin/users/:id/status`, duyệt tin `GET /admin/jobs/pending`, `PATCH /admin/jobs/:id/moderation` — giữ nguyên.

## Ghép nối FE ↔ BE (2026-11-06)
Route FE thật mà link thông báo trỏ tới: `/applications` (đơn + lịch phỏng vấn của ứng viên), `/student/cv`, `/employer/applicants?jobId=` (ứng viên mới).
| Màn | Endpoint đã gắn |
|---|---|
| Trang chủ | `GET /home/summary` (10 nhóm ngành `sectors[]` → `/jobs?sector=`, công ty → `/jobs?companyId=`) |
| Việc làm | `GET /jobs?q&location&field&companyId&jobType&sort&page&size=6`, bookmark `GET /students/me/bookmarks`, `POST/DELETE /jobs/:id/bookmark`, kỹ năng thiếu `GET /students/me/roadmap` |
| Chi tiết việc làm | `GET /jobs/:id`, việc tương tự `GET /jobs?field`, `GET /cvs` + `GET /match` (% phù hợp, kỹ năng khớp/thiếu), `POST /applications` |
| CV của tôi | `GET/POST /cvs`, `POST /cvs/:id/versions` (428 → `POST /cvs/consent` → gửi lại), tự làm mới khi đang phân tích, `GET /cvs/:id/versions/:vid` (link tải 5 phút) |
| Tổng quan sinh viên | `GET /auth/me`, `/applications/me`, `/students/me/interviews`, `/jobs`, `/students/me/roadmap` |
| Đơn ứng tuyển | `GET /applications/me` (`canWithdraw`), `GET /students/me/interviews` |
| Chi tiết ứng viên (HR) | `GET /companies/me/applications/:id` (`allowedTransitions`, CV), `GET /companies/me/interviews?applicationId`, `POST /companies/me/applications/:id/interviews`, `POST /companies/me/interviews/:id/cancel` |
| Tin đã đăng (HR) | `GET /companies/me/jobs` (`applicationCount`, `newApplicationCount`) |
| Admin → Duyệt công ty | `GET /admin/companies?status`, `PATCH /admin/companies/:id/verification` |
| Chuông thông báo (header + sidebar) | `GET /notifications/unread-count`, `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` |
Chưa gắn được: đăng nhập Google/Facebook, xu hướng kỹ năng riêng (`/skill-trends` nay chuyển sang Bản đồ nghề nghiệp › Cơ hội kỹ năng, dữ liệu thật từ tin đang mở), phân tích CV chi tiết kiểu "báo cáo" (component `cv-report` cũ không còn dùng). Trợ lý AI yêu cầu `LLM_PROVIDER=gemini` và `LLM_API_KEY` trong `.env`.

## Verified Hiring trụ 3 (2026-11-20)
| Route | API | Module |
|---|---|---|
| `/employer/talent?jobId=` | `GET /companies/me/jobs/:id/talent`, `POST …/talent/:ref/invite` | talent |
| `/employer/jobs/*` (nút "Phân tích bằng AI") | `POST /companies/me/jobs/analyze` | talent → AI `/internal/ai/jd-analysis` |
| `/student/profile` (công tắc) | `PUT /students/me/discoverable` | talent → profile |
| `/applications` (Lời mời ứng tuyển) | `GET /students/me/invitations`, `POST /students/me/invitations/:id/respond` | talent |
| `/admin/assessment-banks` | `GET /admin/assessment-banks[/:id]`, `POST …/:id/approve|retire` | competency |

## Cập nhật 2026-11-24
| Route | API | Module |
|---|---|---|
| `/jobs` (khung "Việc phù hợp với bạn", chỉ sinh viên) | `GET /match/recommended` → AI `/internal/ai/recommend` | match |
| `/student/profile` (công tắc "Hồ sơ năng lực công khai") | `GET`/`PUT /students/me/public-profile` | talent → profile |
| `/p/[slug]` (công khai, không đăng nhập) | `GET /public/profiles/:slug` | talent → competency, profile, users |
| `/admin` (thẻ "Hàng đợi xử lý nền") | `GET /admin/queues` | admin → messaging |

## Cập nhật 2026-11-27 — Portal HR (MASTER PROMPT §7, `docs/UI_UX_DESIGN_SYSTEM.md`)
Khung chung `ScPortalShell` + `config/portal-sidebar.ts`. API mới (role BUSINESS, chỉ công ty của HR; chưa có hồ sơ công ty → 404):
- `GET /companies/me/dashboard?days=7|30|90` (mặc định 30) →
  `{ company, period: {days, from, to}, goodFitScore, kpis: {openJobs, pendingJobs, totalJobs, totalApplications,
  newApplications, goodFitApplications, upcomingInterviews, hired, awaitingReview}, byStatus, funnel: {applied, reviewed,
  interviewed, hired, rejected}, timeline: [{date, count}], upcomingInterviews[≤5], recentJobs[≤5], topCandidates[≤5],
  activity[≤10], label }`. Không tính đơn `WITHDRAWN`; phễu là số đơn đã từng tới bước đó (không giảm dần sai).
- `GET /companies/me/applications?jobId&status&q&sort=matchScore|appliedAt&page&size≤200` →
  `{ items: [{ id, status, matchScore, appliedAt, updatedAt, studentId, fullName, email, jobId, jobTitle, jobField,
  allowedTransitions, scoreLabel }], total, page, size }`. `q` tìm theo tên/email/tên tin (ký tự `%`/`_` được escape).
- `GET /companies/me/jobs/:id/ranking` → `{ jobId, items, insufficientData, unscored, label }`; mỗi item gồm
  `applicationId, status, appliedAt, allowedTransitions, fullName, email, score, confidence, matchedSkills,
  missingSkills, criteria, limitations, okfVersion` + các trường giải thích (`types/match.ts`). Gọi AI `/internal/ai/talent`
  với `ref = applicationId`; ứng viên AI chưa chấm được nằm ở `unscored`, không bị bỏ.
- `GET /companies/me/jobs` thêm `goodFitCount` (số đơn có `match_score ≥ GOOD_FIT_SCORE`).

## Cập nhật 2026-11-27 — Tri thức đa ngành (MASTER PROMPT ADDENDUM, `docs/UNIVERSAL_CAREER_TAXONOMY.md`)
| Route | API | Module |
|---|---|---|
| `/admin/knowledge` (Tri thức nghề nghiệp) | `GET /admin/knowledge/overview`; `POST/PATCH /admin/knowledge/industries[/:id]`; `GET /admin/knowledge/industries/:id/tree`; `POST/PATCH/DELETE /admin/knowledge/nodes[/:id]`; `GET/PUT /admin/knowledge/nodes/:id/skills`; `GET/POST/PATCH /admin/knowledge/skills[/:id]`; `POST /admin/knowledge/skills/:id/aliases`; `DELETE /admin/knowledge/aliases/:id`; `GET/POST/PATCH/DELETE /admin/knowledge/relations[/:id]`; `POST /admin/knowledge/review {entity, ids}`; `GET/PUT /admin/knowledge/fields`; `GET /admin/knowledge/duplicates`; `GET /admin/knowledge/proposals?status`, `POST /admin/knowledge/proposals/:id/decision {decision: APPROVE_ALIAS\|APPROVE_SKILL\|REJECT}`; `GET /admin/knowledge/export?format=json\|csv`; `POST /admin/knowledge/import {format, dryRun, csv\|skills+relations}`; `GET /admin/knowledge/audit?entity&entityId&page` | knowledge |
| mọi ô "Ngành nghề" / "Lĩnh vực" | `GET /industries` (công khai, ngành đang hoạt động) | knowledge |
| `/employer/talent` (Tìm theo từ khóa) | `GET /companies/me/talent/search?q=` → `{query, recognised, resolved:{skills, nodes}, groups:{DIRECT, RELATED, TRANSFERABLE, INSUFFICIENT: [{ref, alias, matched, related, transferable}]}, poolSize}`; AI `POST /internal/ai/talent/search` | talent → AI |
| `/roadmap` (danh sách việc theo kỹ năng) | `GET /students/me/roadmap` (mỗi item thêm `knowledge: {industry, group, domain, related, prerequisites, jobCount, companyCount, requiredCount, preferredCount}`); `GET /students/me/roadmap/skills/:skillId/jobs` | competency |
| `/assessments` | `POST /students/me/assessments` có thể trả `{status: 'PENDING_REVIEW'}` khi bộ câu AI của ngành cần duyệt đang chờ Admin | competency |
- `POST /companies/me/jobs/analyze`: các thuật ngữ `unmatched` được ghi thành đề xuất tri thức (Admin duyệt).
- Assessment banks: `GET /admin/assessment-banks` liệt kê cả bộ DRAFT (chưa phục vụ); duyệt bộ DRAFT thì bộ đó chuyển ACTIVE.
