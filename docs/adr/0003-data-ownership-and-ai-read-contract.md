# ADR-0003: Core sở hữu schema; AI chỉ ghi bảng AI và chỉ đọc dữ liệu Core qua view

**Bối cảnh.** Hai service dùng chung một MySQL. Trước đây AI Service viết SQL thẳng vào bảng của Core (`job_postings`, `job_skills`, `student_skills`, `skill_assessment_attempts`, `skill_relations`…). Đổi tên cột ở Core thì TypeScript vẫn build qua và AI chỉ hỏng khi chạy.

**Quyết định.**
1. Chỉ Core tạo/sửa schema (TypeORM migrations).
2. AI chỉ ghi bảng/cột AI sở hữu: `cv_versions.parsed_data` (và trạng thái parse), `cv_skills`, `match_results`, `ai_activity_logs`. Kết quả cần vào bảng Core quay lại bằng sự kiện để Core tự ghi.
3. AI đọc dữ liệu Core qua các view `v_ai_*` (migration 0018): `v_ai_open_jobs`, `v_ai_job_requirements`, `v_ai_cv_owner`, `v_ai_declared_levels`, `v_ai_assessed_levels`, `v_ai_skill_relations`. Đây là hợp đồng dữ liệu: Core đổi bảng thì phải giữ view đúng.

**Phương án khác.** Core gửi đủ dữ liệu trong request/sự kiện (AI không đọc DB Core): sạch hơn nhưng phải viết lại toàn bộ luồng matching. Database riêng cho AI + đồng bộ bằng sự kiện: đúng nhất cho microservices, quá nặng cho đồ án.

**Hệ quả.** Lỗi hợp đồng lộ ra ở migration của Core và ở integration test repository của AI trong CI. Mọi truy vấn của AI (kể cả từ điển `skills`, `skill_aliases`, chủ CV) đi qua view; `tests/test_read_contract.py` quét SQL trong `backend/ai/app` và báo lỗi khi gặp tên bảng Core.

**Ngoại lệ đã biết.** Core đọc (không ghi) `match_results` của AI để sắp xếp ứng viên theo điểm (`modules/match`). Giữ lại vì chỉ đọc và tránh một lời gọi HTTP mỗi ứng viên.
