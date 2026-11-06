# FEATURE_MAP.md — SSCIP

> Ánh xạ Route ↔ Web feature ↔ Core module ↔ Endpoint. Endpoint ghi **(có)** là đã tồn tại trong code; **TBD** là chưa có — phải thêm ở Core trước khi làm UI, không tự bịa ở FE.
> Prefix API: `/api/v1`. Mã story theo UserStory v1.1 — cột "Story" cần đối chiếu lại khi mở task (đánh dấu `?` nếu chưa chắc).

## Public / Auth
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/` | jobs (featured) | jobs | `GET /jobs` (có) |
| `/jobs` | jobs | jobs | `GET /jobs?q&page&size...` (có) |
| `/jobs/[id]` | jobs (+ match, bookmarks ghép ở page) | jobs | `GET /jobs/:id` (có) |
| `/login` | auth | auth | `POST /auth/login` (có) |
| `/register` | auth | auth | `POST /auth/register` (có) — body thêm `companyName?` cho BUSINESS; BUSINESS → `PENDING` |
| — | auth | auth | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` (có, thêm `emailVerifiedAt`); `POST /auth/verify-email`, `POST /auth/resend-verification` (có) — trang web `/verify-email?token=` TBD (FE-1) |

## Student Portal (`/student`, role STUDENT)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/student/dashboard` | ghép ở app (applications, match, notifications) | — | dùng endpoint các feature |
| `/student/profile` | profile, skills | profile | `GET/PUT /students/me/profile`, `GET /skills`, `PUT/DELETE /students/me/skills/:skillId` (có) |
| `/student/cvs` | cvs | cvs | `GET/POST /cvs`, `POST /cvs/consent`, `POST /cvs/:cvId/versions` (202), `GET /cvs/:cvId/versions/:versionId` (có) |
| `/student/jobs` | jobs, bookmarks | jobs | `GET /students/me/bookmarks`, `POST/DELETE /jobs/:id/bookmark` (có) |
| `/student/jobs/[id]` | jobs + match + applications (ghép ở page) | match, applications | `GET /match?...` (có), `POST /applications` (có) |
| `/applications` (header FE-1, cần đăng nhập STUDENT) | applications | applications | `GET /applications/me`, `POST /applications/:id/withdraw` (có) |
| `/student/interviews` | interviews | interviews | TBD |
| `/roadmap` (header FE-1, cần đăng nhập STUDENT) | roadmap | competency | `GET /students/me/roadmap?jobId`, `POST /students/me/roadmap/refresh?jobId`, `PUT /students/me/roadmap/items/:id` (có) — xem hợp đồng bên dưới |
| `/assistant` (header FE-1, cần đăng nhập STUDENT) | assistant | (AI) | `POST /assistant/chat` TBD (BE-3) — UI báo "chưa được bật" |
| `/student/notifications` | notifications | notifications | `GET /notifications?unread`, `PATCH /notifications/:id/read` (có) |

## Employer Portal (`/employer`, role BUSINESS — xem BUSINESS_RULES §1)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/employer/company` | company | companies (hiện ở jobs.ts) | `GET/PUT /companies/me` (có) |
| `/employer` (form đăng tin + "Tin đã đăng"), `/employer/jobs/[id]/edit` | employer-jobs | jobs | `GET/POST /companies/me/jobs`, `PUT /companies/me/jobs/:id`, `POST /companies/me/jobs/:id/close` (có) |
| `/employer/applicants?jobId`, `/employer/applicants/[applicationId]?jobId` | applicants | applications | `GET /companies/me/jobs/:jobId/applications`, `PATCH /applications/:id/status` (có) |
| `/employer/interviews` | interviews | interviews | TBD |
| `/employer/notifications` | notifications | notifications | như trên |

## Admin Panel (`/admin`, role ADMIN)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/admin/dashboard` | admin-stats | admin | `GET /admin/stats` (có) |
| `/admin/users` | admin-users | admin | `GET /admin/users`, `PATCH /admin/users/:id/status` (có) |
| `/admin/companies` | admin-moderation | moderation | TBD (duyệt công ty) |
| `/admin/moderation` | admin-moderation | admin → moderation | `GET /admin/jobs/pending`, `PATCH /admin/jobs/:id/moderation` (có) |
| `/admin/ai-logs` | ai-logs | admin | `GET /admin/ai-logs` (có) |

## Khái niệm phụ (không thành feature top-level)
CV version, job skill, application status history, match breakdown, outbox event, refresh token, moderation record.

## Hợp đồng API — BE-1 (2026-11-05)

### Xác thực email (ST-22)
- `POST /auth/register` → `201 { "id": "uuid", "status": "ACTIVE" | "PENDING", "emailVerified": false }`. Gửi email chứa link `${APP_WEB_URL}/verify-email?token=...` (hiệu lực 24 h).
- `POST /auth/verify-email` `{ "token": "..." }` → `204`; link sai / đã dùng / hết hạn → `400 { code, message: "Verification link is invalid or has expired" }`.
- `POST /auth/resend-verification` `{ "email": "..." }` → luôn `204` (không lộ email nào đã đăng ký); link cũ bị vô hiệu.
- `POST /auth/login`: khi `REQUIRE_EMAIL_VERIFICATION=true` và chưa xác thực → `403 "Email is not verified"` (xét trước `PENDING`).

### Lộ trình học (ST-12, module `competency`)
`GET /students/me/roadmap?jobId=<uuid tuỳ chọn>` — không có `jobId` = so với mọi tin đang mở. Lần đầu gọi sẽ tạo lộ trình; tin không mở → 404.
```json
{
  "id": "uuid", "title": "Lộ trình cho IT Support", "jobId": "uuid" | null,
  "createdAt": "...", "updatedAt": "...",
  "source": "CORE_SKILL_GAP",
  "progress": { "completed": 1, "total": 5, "percent": 20 },
  "totalWeeks": 12,
  "items": [{
    "id": "17", "skillId": 13, "skillName": "Docker",
    "priority": 1, "displayOrder": 1,
    "currentLevel": null, "targetLevel": 3, "demandCount": 4,
    "estimatedHours": 30, "weekFrom": 1, "weekTo": 3,
    "learningGuidance": "Cần cho: IT Support, DevOps và 2 việc khác",
    "status": "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED", "completedAt": null
  }]
}
```
- `priority`: 1 (học trước) … 4 — kỹ năng bắt buộc trước kỹ năng ưu tiên, kỹ năng nhiều tin cần trước. Tuần học ước tính 10 giờ/mức × 10 giờ/tuần **[TO BE CONFIRMED]**.
- `POST /students/me/roadmap/refresh?jobId` → `200` cùng dạng; tính lại sau khi sinh viên thêm kỹ năng, giữ trạng thái kỹ năng còn thiếu và giữ kỹ năng đã `COMPLETED`.
- `PUT /students/me/roadmap/items/:id` `{ "status": "COMPLETED" }` → `200` cùng dạng; item của người khác → 404.
- Gợi ý tài liệu / bài thực hành (Figma) chưa có nguồn dữ liệu → chờ BE-3. Khoảng cách kỹ năng hiện tính trong Core (job_skills so với student_skills); khi BE-3 có skill-gap AI thì `source` đổi theo.

### CV
`GET /cvs` và `GET /cvs/:cvId/versions/:versionId` **không còn trả `storageKey`** (đường dẫn thật trong bucket); chỉ `downloadUrl` ký 5 phút.
