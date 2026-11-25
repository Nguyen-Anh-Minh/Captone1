# DATABASE_SCHEMA_ANALYSIS (đọc từ migration thật, 2026-11-25)

Nguồn: `backend/core/src/migrations/0001`–`0025`, các TypeORM entity trong `modules/*/entities`, và các view `v_ai_*` (0018, 0019). Tất cả mục dưới đây đều **VERIFIED**: đọc trực tiếp từ mã nguồn, không suy đoán.

## Ánh xạ khái niệm của prompt sang bảng thật

| Khái niệm trong prompt | Bảng thật | Ghi chú |
|---|---|---|
| Companies | `companies` | `id` CHAR(36) là PK. `owner_user_id` là UNIQUE và FK tới `users`, có ON DELETE CASCADE, nên **mỗi công ty cần một tài khoản HR riêng**. Các cột: `name`, `industry`, `size_range`, `location`, `website`, `description`, `logo_key`, `logo_url` (0005), `verification_status` (CHECK PENDING/VERIFIED/REJECTED), `verified_at`, `created_at`. |
| Job Postings | `job_postings` | PK `id` CHAR(36), FK `company_id` (cascade). `job_type` có CHECK `ck_job_postings_job_type`, nhận INTERNSHIP, FRESHER, PART_TIME, JUNIOR, MIDDLE, SENIOR (0022). `status` có CHECK DRAFT, PENDING, PUBLISHED, REJECTED, CLOSED. Các cột khác: `field`, `location` VARCHAR(150), `is_remote`, `salary_min/max` INT, `description/requirements/benefits` TEXT, `experience_months`, `content_hash` CHAR(64), `published_at`, `expires_at`. Có FULLTEXT ngram trên (`title`, `description`, `requirements`). |
| Job Categories | Không có bảng riêng | Dùng cột `field` (chuỗi tự do) cho ngành, và `domain_tags` / nhóm ngành chỉ có trong JSON. |
| Skills | `skills` | PK `id` INT, `canonical_name` UNIQUE, `category`, `is_active`. |
| Skill Aliases | `skill_aliases` | `alias` UNIQUE, FK `skill_id` (cascade), `source` (SEED/ADMIN/AUTO). |
| Job Skills | `job_skills` | PK (`job_id`, `skill_id`). `requirement` có CHECK REQUIRED/PREFERRED. `min_proficiency` SMALLINT (1–5). |
| Candidate Skills | `cv_skills` (kỹ năng lấy từ CV) và `student_skills` (level tự khai, CHECK 1–5) | Level đã qua đánh giá nằm ở bảng kết quả làm bài (0011), AI đọc qua `v_ai_assessed_levels`. |
| Skill Relations | `skill_relations` (0016) | `relation` có CHECK IMPLIES/SIMILAR/PREREQUISITE. `weight` DECIMAL(3,2), trong khoảng (0, 1]. UNIQUE (`skill_id`, `related_skill_id`, `relation`). CHECK không cho kỹ năng trỏ về chính nó. |
| Skill Taxonomy | Không có bảng cây | Nhóm kỹ năng thể hiện qua cạnh IMPLIES tới một kỹ năng gốc (ví dụ Android ⇒ Mobile Development). Cây phân loại đầy đủ chỉ là tài liệu (`skill-taxonomy.json`). |
| Matching Results | `match_results` | UNIQUE (`cv_version_id`, `job_id`, `job_content_hash`), FK tới job có cascade. Lưu `okf_score`, `display_score`, `matched_skills`/`missing_skills`/`okf_factors` dạng JSON, `okf_version`. |
| Job Recommendations | Không có bảng | Tính khi gọi (`POST /internal/ai/recommend`), cache qua `match_results`. |
| Data Sources, Import Batches | Không có | Lô dữ liệu nhận diện qua migration (0006, 0023, 0026). Khoá idempotent là (công ty, tiêu đề) và email chủ tài khoản. |

## Quan hệ giữa các bảng

- Company → Job Posting: một–nhiều (`job_postings.company_id`).
- Job Posting ↔ Skills: nhiều–nhiều qua `job_skills`.
- Candidate ↔ Skills: nhiều–nhiều qua `cv_skills` (theo từng bản CV) và `student_skills`.
- Skill → Skill Relations: quan hệ có loại và trọng số.
- CV version → Matching Results ← Job Posting.

## Điểm cần chú ý khi import

- **FK không có cascade tới `job_postings`:** `applications.job_id` và `mock_interview_sessions.job_id`. Ngoài ra `company_reviews.application_id` trỏ tới `applications` cũng không có cascade. Vì vậy phần `down` phải xoá các bảng này trước khi xoá tin.
- **Danh sách "Nhà tuyển dụng nổi bật"** (`jobs.service.ts`) chỉ lấy công ty `VERIFIED`. 31 công ty mới ở trạng thái PENDING nên có tin trên trang việc làm nhưng không vào danh sách này.
- **Bộ đọc của AI** (ADR-0003) chỉ đọc qua các view `v_ai_*`. Dữ liệu mới vào đúng các bảng nguồn nên các view tự thấy, không cần sửa gì.
