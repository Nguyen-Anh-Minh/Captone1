# Database audit — 2026-12-06 (M6)

MySQL 8.4, TypeORM migrations `backend/core/src/migrations` (0001 → 0038). Nguồn: đọc 38 file migration bằng script
(đếm `CREATE TABLE`, `FOREIGN KEY`, `DROP` trong `up`, có/không `down`) và các lần kiểm tra trên DB dev đã ghi trong
`IMPLEMENTATION_PLAN.md` (checkpoint 2026-11-27) và `_check/admin-m1/run.log` của pipeline. Không truy vấn DB dev trong
lượt audit này.

## 1. Kết quả tổng hợp

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| DB-01 | 38/38 migration có `down`; không migration nào `DROP TABLE/COLUMN/VIEW` trong `up` (chỉ thêm) | — | OK |
| DB-02 | Mỗi lần deploy: backup DB dev (`mysqldump`) → chạy migration trên MySQL tạm dựng từ chính bản backup (`MIGTEST_OK`) → mới deploy. Lần gần nhất 2026-12-06 08:28 | — | OK |
| DB-03 | Backup được khôi phục thử thành công (11-27: 51 bảng + 8 view, số dòng khớp); `scripts/backup.ps1`, `restore.ps1` | — | OK |
| DB-04 | Toàn bộ bảng `InnoDB`, `utf8mb4` / `utf8mb4_0900_ai_ci` (tiếng Việt có dấu) | — | OK |
| DB-05 | 58 bảng được tạo qua các migration; 90 khoá ngoại, 53 khoá ngoại `ON DELETE CASCADE` | — | OK, xem DB-09 |
| DB-06 | AI Service chỉ đọc qua view `v_ai_*` (hợp đồng đọc có phiên bản, migration 0019) và chỉ ghi vào bảng của nó (`cv_versions` trạng thái, `match_results`, `ai_activity_logs`…) | — | OK |
| DB-07 | Kết quả match có khoá duy nhất `(cv_version_id, job_id, job_content_hash)`; `content_hash` của tin gồm cả level tối thiểu, lĩnh vực, yêu cầu bằng cấp (AM-07) | — | OK |
| DB-08 | Xoá người dùng là **xoá mềm** (`users.deleted_at/deleted_by`, 0033): CV, đơn, nhật ký giữ nguyên, khôi phục được | — | OK |
| DB-09 | Vì có 53 cascade, một lệnh `DELETE FROM users` thủ công sẽ xoá dây chuyền hồ sơ, CV, token… Ứng dụng không bao giờ xoá cứng, nhưng thao tác tay trên DB thì có | Medium | ACCEPTED — quy tắc dự án: không xoá/reset DB, chỉ xoá mềm qua Admin |
| DB-10 | 6 bảng không còn mã nào đọc/ghi (`ai_feedback` đã được dùng từ 0039): `company_reviews`, `mock_interview_sessions`, `mock_interview_answers`, `skill_trends`, `skill_gap_roadmaps`, `educations` | Low | OPEN — giữ lại (xoá bảng = migration phá huỷ); ghi chú trong tài liệu để không ai nghĩ tính năng đã có |
| DB-11 | Mật khẩu chỉ lưu bcrypt; refresh/email/reset token chỉ lưu SHA-256 | — | OK |
| DB-12 | `ai_activity_logs` có chỉ mục `(request_type, created_at)` → đủ để tính p50/p95 từng giai đoạn AI (M10, `perf/ai-stages.sql`) | — | OK |
| DB-13 | DB dev còn tài khoản kiểm thử (`e2e.*`, `cvperf.*`, `perf.*`, `hr-member-test`) | Low | FIXED 2026-12-06: 37 tài khoản xoá mềm qua Admin (`POST /admin/users/bulk` DELETE, có nhật ký `USER_DELETE`), khôi phục được. Mỗi lần chạy `sscip-perf.cmd` sẽ tạo thêm 1 tài khoản `perf.*` |
| DB-14 | Tài khoản demo sinh viên đang giữ một CV trông như CV thật (tải lên 12/04) | Medium | ACCEPTED (nhóm quyết giữ, 2026-12-06) — không đưa vào báo cáo, ảnh chụp hay benchmark |
| DB-16 | Migration 0039 (chỉ thêm, có `down`): cột nguyện vọng trong `student_profiles` (có CHECK lương tối đa ≥ tối thiểu), `ai_feedback.rating/job_id` + khoá duy nhất, bảng `job_drafts`, `ai_model_registry` | — | Chờ build; pipeline chạy migtest trên bản backup trước khi deploy |
| DB-15 | Migration đã chạy không được sửa; CI chạy up → revert 8 → up trên MySQL sạch (job `migrations`) | — | OK |

## 2. Nhóm bảng chính

| Nhóm | Bảng |
|---|---|
| Tài khoản | `users`, `roles`, `refresh_tokens`, `auth_tokens`, `admin_audit_logs` |
| Sinh viên | `student_profiles`, `student_skills`, `projects`, `certifications`, `student_gap_answers`, `bookmarks`, `talent_invitations` |
| CV | `cvs`, `cv_versions`, `cv_skills`, `cv_confirmed_data`, `cv_access_logs` |
| Doanh nghiệp, tin | `companies`, `company_members`, `job_postings`, `job_skills`, `job_qualifications`, `job_field_sectors`, `moderation_records` |
| Tuyển dụng | `applications`, `application_status_history`, `interviews`, `notifications` |
| Tri thức | `industries`, `career_nodes`, `skills`, `skill_aliases`, `skill_relations`, `skill_career_nodes`, `knowledge_proposals`, `knowledge_audit_logs` |
| Đánh giá, lộ trình | `skill_competencies`, `skill_rubrics`, `assessment_questions`, `skill_assessment_attempts`, `skill_assessment_answers`, `skill_roadmaps`, `skill_roadmap_items`, `skill_learning_plans`, `learning_progress` |
| AI | `match_results`, `ai_jobs`, `ai_activity_logs`, `assistant_conversations`, `assistant_messages`, `outbox_events` |

## 3. Đề xuất

1. DB-14: nhóm quyết định giữ CV hiện tại của tài khoản demo (2026-12-06); không dùng CV đó trong báo cáo, ảnh chụp hay benchmark.
2. DB-10: khi nhóm chắc chắn bỏ các tính năng đó, thêm một migration riêng (có `down` tạo lại bảng) sau khi backup.
