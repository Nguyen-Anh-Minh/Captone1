# SMART CAREER & INTERNSHIP PLATFORM (SSCIP)
# DATABASE CONVENTIONS & SCHEMA SPECIFICATION (MYSQL 8.4)

**Document Version:** 1.0  
**Date:** 2026-10-29  
**Target RDBMS:** MySQL 8.4 LTS (InnoDB Engine, utf8mb4_unicode_ci)  
**Số bảng hiện tại:** 63 bảng, 91 khóa ngoại (migration 0001-0045, 26/12/2026). Danh sách theo nhóm bên dưới là thiết kế 52 bảng ngày 29/10/2026, giữ để tham khảo; nguồn đúng là `backend/core/src/migrations`.  

---

## 1. NGUYÊN TẮC CHUẨN HOÁ DATABASE

### 1.1. RDBMS Chính Thức
- Toàn bộ hệ sinh thái backend (NestJS Core Service, FastAPI AI Service, Background Workers, CI/CD pipelines) sử dụng **MySQL 8.4**.
- Nghiêm cấm sử dụng cú pháp hoặc tiện ích mở rộng của PostgreSQL.

### 1.2. Quy Tắc Chuyển Đổi PostgreSQL sang MySQL 8.4
| PostgreSQL (Cũ) | MySQL 8.4 (Chính Thức) | Ghi Chú |
|---|---|---|
| `UUID PRIMARY KEY DEFAULT gen_random_uuid()` | `CHAR(36) PRIMARY KEY DEFAULT (UUID())` hoặc `VARCHAR(36)` | Có thể sinh UUID từ ứng dụng (v4) hoặc default `(UUID())` |
| `BIGINT GENERATED ALWAYS AS IDENTITY` | `BIGINT AUTO_INCREMENT PRIMARY KEY` | Khóa chính tự tăng cho bảng giao dịch/audit |
| `TIMESTAMPTZ` | `DATETIME(3)` hoặc `TIMESTAMP` | Khuyên dùng `DATETIME(3)` UTC để hỗ trợ mili-giây |
| `JSONB` | `JSON` | Truy vấn dữ liệu JSON dùng toán tử `->` hoặc `JSON_EXTRACT` |
| `vector(768)` (pgvector) | `JSON` hoặc `BLOB` (lưu mảng float) | Tính tương đồng bằng ứng dụng; hiện chưa dùng |
| `col ILIKE '%pattern%'` | `col LIKE '%pattern%'` | MySQL collation `utf8mb4_unicode_ci` mặc định case-insensitive |
| `CAST(x AS INT)` hoặc `x::int` | `CAST(x AS SIGNED)` | Không dùng toán tử `::` của PostgreSQL |
| `NOW() - INTERVAL '7 days'` | `NOW() - INTERVAL 7 DAY` | Không có dấu nháy đơn trong đơn vị thời gian |
| `ORDER BY score DESC NULLS LAST` | `ORDER BY (score IS NULL), score DESC` | MySQL sắp xếp NULL lên đầu khi DESC |
| `UPDATE ... RETURNING id` | Không hỗ trợ; dùng `SELECT ... FOR UPDATE` | Hoặc kiểm tra `affected_rows` |
| `btrim(email)` | `TRIM(email)` | Cú pháp chuẩn SQL |

### 1.3. Quy Chuẩn Đặt Tên (Naming Conventions)
- **Tên bảng:** `snake_case`, danh từ số nhiều (ví dụ: `users`, `job_postings`, `applications`, `mock_interview_sessions`).
- **Tên cột:** `snake_case`, rõ ràng về ngữ nghĩa:
  - Khóa chính: `id`.
  - Khóa ngoại: `{singular_table_name}_id` (ví dụ: `user_id`, `job_id`, `company_id`).
  - Cờ boolean: `is_{action}` hoặc `has_{feature}` (ví dụ: `is_active`, `is_remote`, `is_default`).
  - Thời gian: `{action}_at` (ví dụ: `created_at`, `updated_at`, `published_at`, `expires_at`, `read_at`).
- **Tên chỉ mục:**
  - Khóa chính: `PRIMARY`.
  - Khóa ngoại: `fk_{table}_{foreign_table}`.
  - Chỉ mục duy nhất: `ux_{table}_{col1}_{col2}`.
  - Chỉ mục thông thường: `ix_{table}_{col1}_{col2}`.

---

## 2. DANH MỤC 52 BẢNG HỆ THỐNG THEO 8 NHÓM CHỨC NĂNG

### Nhóm 1: Identity, Accounts & Profile (11 bảng)
1. `roles`: Danh mục vai trò người dùng (STUDENT, BUSINESS, ADMIN).
2. `users`: Bảng tài khoản trung tâm, email, hashed password, trạng thái (PENDING, ACTIVE, LOCKED).
3. `auth_tokens`: Lưu trữ token xác thực email (ST-22) và token reset mật khẩu (ST-23).
4. `refresh_tokens`: Lưu hash refresh token, ngày hết hạn và ngày thu hồi.
5. `oauth_accounts`: Liên kết tài khoản mạng xã hội (Google OAuth 2.0 - ST-03).
6. `candidate_profiles`: Thông tin hồ sơ sinh viên/ứng viên (headline, bio, địa điểm).
7. `educations`: Lịch sử học vấn của ứng viên (trường, ngành học, GPA, niên khóa).
8. `experiences`: Lịch sử kinh nghiệm/thực tập của ứng viên.
9. `candidate_projects`: Các dự án học thuật hoặc cá nhân ứng viên đã thực hiện.
10. `certifications`: Chứng chỉ chuyên môn của ứng viên.
11. `candidate_skills`: Kỹ năng ứng viên tự khai báo và đánh giá độ thành thạo.

### Nhóm 2: CV Management & AI Skill Extraction (6 bảng)
12. `cvs`: Quản lý hồ sơ CV cha của ứng viên (tên CV, cờ mặc định, soft delete).
13. `cv_versions`: Quản lý các phiên bản upload của CV, storage key (MinIO), trạng thái parse, điểm ATS.
14. `cv_extractions`: Dữ liệu có cấu trúc trích xuất từ CV (JSON học vấn, kinh nghiệm, mục tiêu).
15. `cv_skills`: Danh sách kỹ năng AI trích xuất được từ CV kèm bằng chứng và độ tin cậy.
16. `cv_embeddings`: Vector embedding của CV hỗ trợ Semantic Search.
17. `cv_improvement_suggestions`: Gợi ý cải thiện CV sinh bởi AI (ST-07).

### Nhóm 3: Company & Job Postings (6 bảng)
18. `companies`: Thông tin doanh nghiệp (tên, logo, website, quy mô, trạng thái xác minh).
19. `company_members`: Danh sách recruiter thuộc doanh nghiệp (HR-13).
20. `job_postings`: Tin tuyển dụng (tiêu đề, loại việc, mô tả, yêu cầu, lương, hạn nộp, trạng thái PENDING/PUBLISHED/CLOSED).
21. `job_skills`: Kỹ năng yêu cầu của tin tuyển dụng (bắt buộc REQUIRED hoặc ưu tiên PREFERRED).
22. `job_embeddings`: Vector embedding của bản tin tuyển dụng (ST-09).
23. `job_bookmarks`: Danh sách tin tuyển dụng sinh viên đã lưu (ST-10).

### Nhóm 4: Application & AI Matching (6 bảng)
24. `applications`: Hồ sơ ứng tuyển (student_id, job_id, cv_version_id, trạng thái hồ sơ, điểm Match Score snapshot).
25. `application_status_history`: Lịch sử dịch chuyển trạng thái hồ sơ ứng viên (Audit Trail).
26. `match_results`: Kết quả phân tích độ phù hợp từ OKF (điểm tổng, trạng thái SUCCESS/FAILED).
27. `match_skill_details`: Chi tiết kỹ năng khớp (matched) và kỹ năng thiếu (missing) giữa CV và JD.
28. `ai_screening_results`: Nhận định sàng lọc ứng viên tự động của AI cho HR (HR-07).
29. `interviews`: Quản lý lịch phỏng vấn (thời gian, hình thức, địa điểm/link, kết quả) (HR-09).

### Nhóm 5: Skill Gap Roadmaps & Career Development (5 bảng)
30. ~~`competency_assessments`~~ / 31. ~~`competency_skill_scores`~~: chỉ có trong thiết kế cũ, **chưa migration nào tạo**. Đã thay bằng các bảng đánh giá theo từng skill ở migration `0011` (bên dưới).
32. `skill_roadmaps`: Lộ trình cải thiện kỹ năng tổng quan (ST-12).
33. `skill_roadmap_items`: Các bước/milestones trong lộ trình kèm tài liệu gợi ý học tập (+ `target_level_source`, migration 0010).
- Đánh giá kỹ năng (migration 0011, module `competency`): `skill_rubrics` (rubric có version, ngưỡng chấm), `skill_competencies` (nhóm năng lực gắn level 1–5), `assessment_questions` (câu chọn đáp án, `answer_key` chỉ ở server), `skill_assessment_attempts` (lịch sử bất biến; `assessed_level` 0–5 chỉ khi `result = ASSESSED`), `skill_assessment_answers`. Seed rubric `csharp-r1` ở 0012. `skill_rubrics.origin` (`CURATED` | `AI_GENERATED`), `generated_by`, `reviewed_at` ở 0013.
- Lộ trình v2 (0014): `learning_progress` (PK student_id + skill_id, status NOT_STARTED/IN_PROGRESS/READY), `skill_learning_plans` (UNIQUE skill_id + target_level, JSON nội dung). `skill_roadmaps`/`skill_roadmap_items` (0004) không còn được đọc/ghi; giữ lại, không xoá.
- `student_skills.proficiency_source` (0010): `SELF_REPORTED` | `LEGACY`; dữ liệu cũ được backfill `LEGACY`, không bao giờ coi là đã xác minh.
34. `career_recommendations`: Khuyến nghị vị trí việc làm hoặc định hướng phát triển từ AI (ST-28).

### Nhóm 6: Market Trends & Forecasting (4 bảng)
35. `trend_sources`: Nguồn thu thập dữ liệu xu hướng tuyển dụng thị trường.
36. `skill_trend_observations`: Ghi nhận tần suất xuất hiện kỹ năng trên thị trường theo thời gian.
37. `skill_trend_aggregates`: Dữ liệu xu hướng tổng hợp theo tháng/quý (ST-27).
38. `skill_forecasts`: Dự báo nhu cầu kỹ năng trong tương lai gần.

### Nhóm 7: Mock Interview AI (2 bảng)
39. `mock_interview_sessions`: Phiên phỏng vấn thử nghiệm theo tin tuyển dụng (ST-13).
40. `mock_interview_qa`: Chi tiết từng câu hỏi, câu trả lời của ứng viên và phản hồi/chấm điểm từ AI.

### Nhóm 8: Reviews, Moderation, System & Infrastructure (12 bảng)
41. `company_reviews`: Đánh giá công ty của sinh viên (rating, nhận xét) (ST-19).
42. `skills`: Từ điển kỹ năng chuẩn hóa (canonical name, category_id, is_active).
43. `skill_aliases`: Từ đồng nghĩa của kỹ năng (ví dụ: "React", "ReactJS", "React.js").
44. `skill_categories`: Phân loại danh mục kỹ năng (Frontend, Backend, DevOps,...) (AD-09).
45. `notifications`: Thông báo trong ứng dụng cho người dùng (ST-18).
46. `notification_delivery_logs`: Nhật ký gửi thông báo/email (AD-07.2).
47. `moderation_records`: Nhật ký kiểm duyệt của Admin (duyệt công ty, duyệt tin, khóa user) (AD-03, AD-04).
48. `ai_activity_logs`: Nhật ký gọi dịch vụ AI (độ trễ, lỗi, cache hit, không chứa PII) (AD-06).
49. `ai_feedback`: Ý kiến phản hồi của người dùng về kết quả AI (ST-21).
50. `ai_model_versions`: Quản lý cấu hình phiên bản mô hình AI (AD-10).
51. `data_deletion_requests`: Quản lý yêu cầu xoá tài khoản và dữ liệu người dùng (ST-25, TS-11, AD-11).
52. `outbox_events`: Bảng Transactional Outbox ghi nhận sự kiện trước khi đẩy sang RabbitMQ.

---

## 3. THỨ TỰ THỰC THI MIGRATIONS (0001 - 0006)

Hệ thống migrations được tổ chức tuần tự:
- `0001_init_schema.sql`: Khởi tạo bảng roles, users, auth_tokens, refresh_tokens, oauth_accounts, profiles, skills, outbox.
- `0002_cv_and_jobs.sql`: Khởi tạo cvs, cv_versions, cv_skills, companies, job_postings, job_skills, bookmarks.
- `0003_applications_and_match.sql`: Khởi tạo applications, status history, match_results, match_details, interviews.
- `0004_roadmaps_and_mock_interview.sql`: Khởi tạo skill_roadmaps, roadmap_items, mock_interview_sessions, mock_interview_qa.
- `0005_moderation_logs_and_deletion.sql`: Khởi tạo moderation_records, ai_activity_logs, ai_feedback, data_deletion_requests, reviews.
- `0006_trends_and_categories.sql`: Khởi tạo skill_categories, ai_model_versions, notification_delivery_logs, trend tables.

---

## 4. NGUYÊN TẮC QUẢN TRỊ DỮ LIỆU
1. **Không sửa đổi migration đã áp dụng:** Khi cần thay đổi cột/bảng, luôn tạo migration mới (forward-only).
2. **Bảo toàn dữ liệu:** Không chạy các câu lệnh drop database/drop table trên môi trường có dữ liệu kiểm thử.
3. **Soft Delete vs Hard Delete:** 
   - `cvs` và `job_postings` sử dụng soft delete (`deleted_at IS NULL`).
   - `data_deletion_requests` thực hiện hard delete hoặc ẩn danh hóa (anonymization) theo quy trình tuân thủ chính sách bảo mật dữ liệu.

