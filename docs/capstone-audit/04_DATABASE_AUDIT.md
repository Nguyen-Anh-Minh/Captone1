# 04 — Database Audit (Phase 4)

Phạm vi: **static analysis** 39 migration (`backend/core/src/migrations/0001…0039`) + bằng chứng runtime đã có (backup,
migtest, TC-CV-CONCURRENT-001, API hôm nay). Không truy vấn trực tiếp DB dev trong lượt audit này (không có client DB từ
môi trường audit; mọi thao tác trên DB đi qua ứng dụng). Bản chi tiết trước: `docs/audit/DATABASE_AUDIT.md`.

## 1. Tổng quan

| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| Migration | 39, tất cả có `down`, không `DROP` trong `up` | quét script; `0039-preferences-feedback-drafts-models.ts` |
| Bảng | 58 bảng tạo qua 0001–0038 + 2 bảng mới 0039 (`job_drafts`, `ai_model_registry`) | quét `CREATE TABLE` |
| View cho AI | `v_ai_open_jobs`, `v_ai_skills`, `v_ai_skill_aliases`, `v_ai_career_nodes`, `v_ai_skill_career_nodes`, `v_ai_job_qualifications` | 0019, 0028, 0030, 0031 |
| Khoá ngoại | 90, trong đó 53 `ON DELETE CASCADE` | quét |
| Engine / charset | InnoDB, `utf8mb4_0900_ai_ci` | `0001:359` |
| Migration an toàn khi deploy | backup → chạy migration trên MySQL tạm dựng từ backup → deploy; lần gần nhất 2026-12-06 09:11–09:15 `MIGTEST_OK` (có 0039) | `_check/admin-m1/run.log` |
| CI | up → revert 8 → up trên MySQL sạch | `.github/workflows/ci.yml` job `migrations` |

## 2. Constraints matrix (bảng nghiệp vụ chính)

| Bảng | PK | UNIQUE | CHECK | FK chính | Index đáng chú ý |
|---|---|---|---|---|---|
| `users` | id CHAR(36) | email | status ∈ PENDING/ACTIVE/LOCKED | role_id → roles | (role_id, status); `deleted_at` (0033) |
| `student_profiles` | user_id | public_slug | 0039: lương max ≥ min, career_level, employment_type | user_id → users CASCADE | — |
| `companies`, `company_members` | id | owner_user_id | role ∈ OWNER/MEMBER | members → companies/users CASCADE | company_id |
| `cvs` | id | — | — | student_id → student_profiles CASCADE | — |
| `cv_versions` | id | (cv_id, version_no) | parse_status ∈ UPLOADED/PARSING/PARSED/FAILED | cv_id → cvs CASCADE | parse_status |
| `job_postings` | id | — | status ∈ DRAFT/PENDING/PUBLISHED/REJECTED/CLOSED | company_id → companies CASCADE | (status, field, published_at); (company_id, status); FULLTEXT ngram |
| `applications` | id | (student_id, job_id) | status ∈ 6 giá trị | student, job, **cv_version_id** (không cascade) | (job_id, match_score) |
| `application_status_history` | id | — | — | application CASCADE; changed_by → users | — |
| `match_results` | id | (cv_version_id, job_id, job_content_hash) | status | cv_version, job CASCADE | — |
| `outbox_events` | id | event_id | status ∈ PENDING/SENT | — | (status, created_at) |
| `notifications` | id | dedupe_key | channel, delivery_status | user CASCADE | (user_id, read_at, created_at) |
| `refresh_tokens` | id | token_hash | — | user CASCADE | — |
| `ai_feedback` (0039) | id | (user_id, result_type, result_id) | rating ∈ 3 giá trị | user CASCADE | created_at |
| `job_drafts` (0039) | user_id | — | — | user, company CASCADE | — |
| `ai_model_registry` (0039) | id | (provider, model, model_version, prompt_version) | status, purpose | created_by SET NULL | — |
| `skill_assessment_attempts` | id | — | score 0–1, level 0–5, level cần result | student | (student, skill, graded_at) |

## 3. Mười câu hỏi bắt buộc

| # | Câu hỏi | Trả lời | Bằng chứng | Mức chắc chắn |
|---|---|---|---|---|
| 1 | Một CV nhiều phiên bản? | Có. Mỗi sinh viên 1 CV đang dùng, nhiều `cv_versions` (version_no tăng) | UNIQUE (cv_id, version_no); `cvs.service.ts` | Chắc chắn |
| 2 | Hai request đồng thời tạo trùng version? | Không trong lần thử: 8 upload đồng thời vào 1 CV → 8 phiên bản, version_no không trùng, checksum khớp | TC-CV-CONCURRENT-001 kịch bản A (2026-11-28) + UNIQUE | Chắc chắn (n = 8) |
| 3 | Đơn ứng tuyển tham chiếu đúng CV version? | Có: `applications.cv_version_id` NOT NULL FK | 0001 applications | Chắc chắn |
| 4 | Sửa CV có làm đổi bằng chứng đơn cũ? | Không: tải CV mới = phiên bản mới, đơn cũ giữ id phiên bản cũ; dòng phiên bản không bao giờ xoá. File chỉ bị xoá bởi job lưu giữ (`cv-retention.job.ts`, 03:00) khi **CV đã bị sinh viên xoá > 90 ngày** (`CV_RETENTION_DAYS`) và không còn đơn đang xử lý / mới đổi trong 90 ngày dùng phiên bản đó | `cv-retention.job.ts`, `cvs.service.ts:276-284` | Chắc chắn (đọc code); chưa chạy thử job |
| 5 | Sửa JD thì kết quả match cũ? | `content_hash` đổi (gồm level tối thiểu, lĩnh vực, yêu cầu bằng cấp) → khoá cache và khoá `match_results` mới → tính lại; dòng cũ giữ lại (không xoá) | `jobs.service.ts` `contentHash`, `job-rules.spec.ts` | Chắc chắn |
| 6 | Xoá tài khoản? | Admin chỉ xoá mềm (`deleted_at`), dữ liệu giữ nguyên, khôi phục được; token bị chặn ngay | 0033; thử thật 37 tài khoản 2026-12-06 | Chắc chắn |
| 7 | DB OK nhưng lưu file lỗi? | Không xảy ra theo thứ tự: file lưu **trước**; lỗi lưu file → trả lỗi, chưa có dòng DB | `cvs.service.ts:170-214` | Chắc chắn (đọc code) |
| 8 | File OK nhưng DB lỗi? | Xoá file bù trừ (best-effort); nếu xoá bù cũng lỗi → **file mồ côi** trong MinIO (chỉ ghi log) | `cvs.service.ts:194-195` | Chắc chắn (đọc code); chưa thử lỗi thật |
| 9 | Cache stale sau sửa CV/JD? | Không theo thiết kế: khoá chứa CV version, content_hash, phiên bản OKF, hash ontology, level, parser | `matching.py:_model_key` + test | Chắc chắn |
| 10 | Dữ liệu mồ côi? | Có thể có file mồ côi (Q8) và ngược lại dòng `cv_versions` trỏ tới file đã xoá nếu purge xoá object xong mà transaction DB lỗi (`cvs.service.ts:279-284`). Chưa có job đối soát MinIO ↔ DB | đọc code | NOT VERIFIED số lượng thực tế |

## 4. Transaction, đồng thời

- Ghi nghiệp vụ + sự kiện trong **một transaction** (outbox) — `enqueueEvent(em, …)`.
- Chống ghi đè: `users.row_version` (0033) cho Admin sửa người dùng; `cv_confirmed_data.rowVersion` (API cv-review trả `rowVersion`).
- Kiểm duyệt tin: 409 nếu HR sửa tin trong lúc Admin đọc (`moderate-job.dto.ts` `contentHash`).
- Upsert chống trùng: bookmark (PK kép, thử 2 lần → 1 dòng), feedback, job draft, match_results.
- Isolation level: mặc định MySQL REPEATABLE READ, không đặt riêng — NOT VERIFIED có deadlock khi tải lớn.
- Pagination: `/jobs`, `/admin/users`, `/admin/audit-logs` có `page/size`; `GET /students/me/bookmarks` không phân trang (số lượng nhỏ).

## 5. Điểm yếu

| ID | Điểm yếu | Mức | Ghi chú |
|---|---|---|---|
| DBW-01 | 53 cascade: một `DELETE` tay trên `users` xoá dây chuyền | Medium | Quy ước: chỉ xoá mềm |
| DBW-02 | Không đối soát file MinIO ↔ DB (Q8, Q10) | Low | Thêm job đối soát nếu triển khai thật |
| DBW-03 | 6 bảng không có mã dùng (`company_reviews`, `mock_interview_sessions`, `mock_interview_answers`, `skill_trends`, `skill_gap_roadmaps`, `educations`) | Low | Không nên vẽ lên ERD slide |
| DBW-04 | Tài khoản demo sinh viên giữ một CV trông như thật | Medium | Không dùng trong slide/ảnh |
| DBW-05 | `GET /students/me/roadmap/skills/:id/plan` ghi dữ liệu (xếp việc AI) dù là GET | Low | — |

ERD rút gọn cho slide: `diagrams/05_AS-IS_ERD_core.mmd` (10 thực thể). ERD chi tiết cho phụ lục: sinh từ migration khi
cần (không vẽ tay để tránh sai).
