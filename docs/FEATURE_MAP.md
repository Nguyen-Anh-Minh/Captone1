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
| `/register` | auth | auth | `POST /auth/register` (có) |
| — | auth | auth | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` (có); email verify TBD |

## Student Portal (`/student`, role STUDENT)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/student/dashboard` | ghép ở app (applications, match, notifications) | — | dùng endpoint các feature |
| `/student/profile` | profile, skills | profile | `GET/PUT /students/me/profile`, `GET /skills`, `PUT/DELETE /students/me/skills/:skillId` (có) |
| `/student/cvs` | cvs | cvs | `GET/POST /cvs`, `POST /cvs/consent`, `POST /cvs/:cvId/versions` (202), `GET /cvs/:cvId/versions/:versionId` (có) |
| `/student/jobs` | jobs, bookmarks | jobs | `GET /students/me/bookmarks`, `POST/DELETE /jobs/:id/bookmark` (có) |
| `/student/jobs/[id]` | jobs + match + applications (ghép ở page) | match, applications | `GET /match?...` (có), `POST /applications` (có) |
| `/student/applications` | applications | applications | `GET /applications/me`, `POST /applications/:id/withdraw` (có) |
| `/student/interviews` | interviews | interviews | TBD |
| `/student/roadmap` | competency | competency | TBD (Should/Could) |
| `/student/notifications` | notifications | notifications | `GET /notifications?unread`, `PATCH /notifications/:id/read` (có) |

## Employer Portal (`/employer`, role BUSINESS — xem BUSINESS_RULES §1)
| Route | Web feature | Core module | Endpoint |
|---|---|---|---|
| `/employer/dashboard` | ghép ở app | — | — |
| `/employer/company` | company | companies (hiện ở jobs.ts) | `GET/PUT /companies/me` (có) |
| `/employer/jobs` | employer-jobs | jobs | `GET/POST /companies/me/jobs`, `PUT /companies/me/jobs/:id`, `POST /companies/me/jobs/:id/close` (có) |
| `/employer/jobs/[id]/applicants` | applicants | applications | `GET /companies/me/jobs/:jobId/applications`, `PATCH /applications/:id/status` (có) |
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
