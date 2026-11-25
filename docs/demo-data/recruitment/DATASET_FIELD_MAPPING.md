# DATASET_FIELD_MAPPING (JSON → entity → cột DB)

Ký hiệu cột "Cách lưu":
- **Cột**: có cột riêng trong DB.
- **Văn bản**: ghi thành một dòng chữ trong cột TEXT (DB không có cột riêng, và prompt cấm thêm cột).
- **Chỉ JSON**: chỉ có trong file dữ liệu, không vào DB.

| Field JSON | Entity / cột | Cách lưu |
|---|---|---|
| `external_id` | — | Chỉ JSON. Khoá idempotent trong DB là (`companies.name`, `job_postings.title`). |
| `title` | `JobPosting.title` → `job_postings.title` | Cột |
| `company_reference`, `company_name` | `job_postings.company_id` → `companies.id`, tra theo tên | Cột (khoá ngoại) |
| `company_logo_path` | `Company.logoUrl` → `companies.logo_url` | Cột. Công ty mới để NULL, web hiện chữ viết tắt tô màu. |
| `company_logo_source` | — | Chỉ JSON (`companies.json`, `sources.json`) |
| `company_website` | `companies.website` | Cột |
| `industry` | `companies.industry` | Cột |
| `category`, `subcategory`, `domain_tags`, `keywords` | — | Chỉ JSON. Ngành của tin lưu ở `job_postings.field`. |
| `field` | `job_postings.field` | Cột |
| `job_level` | `JobPosting.jobType` → `job_postings.job_type` | Cột. Giá trị nằm trong JOB_TYPES của migration 0022. |
| `employment_type` | Suy từ `job_type` (INTERNSHIP = Thực tập, PART_TIME = Bán thời gian, còn lại là toàn thời gian) | Chỉ JSON |
| `location` | `job_postings.location` | Cột |
| `work_mode` | `is_remote` (chỉ đúng khi Remote) và dòng "Hình thức làm việc: …" trong `description` | Cột + Văn bản. "Hybrid" chỉ có trong văn bản. |
| `salary_min`, `salary_max` | `salary_min`, `salary_max` (INT, VND) | Cột |
| `salary_currency` | — | Chỉ JSON (cả hệ thống dùng VND) |
| `experience_min` | `experience_months` = năm × 12. OKF dùng giá trị này để chấm điểm kinh nghiệm. | Cột |
| `experience_max` | Dòng "Kinh nghiệm: …" trong `requirements` | Văn bản |
| `education_required` | Dòng "Bằng cấp: …" trong `requirements` | Văn bản |
| `vacancies`, `working_time` | Dòng "Số lượng tuyển: …" và "Thời gian làm việc: …" trong `description` | Văn bản |
| `summary`, `responsibilities` | Dòng đầu và các gạch đầu dòng của `description` | Văn bản |
| `requirements`, `preferred_qualifications` | `job_postings.requirements` (các dòng ưu tiên bắt đầu bằng "Ưu tiên:") | Văn bản |
| `benefits` | `job_postings.benefits`, kèm câu "quyền lợi giả lập" | Văn bản |
| `required_skills`, `preferred_skills` | `job_skills` (`requirement`, `min_proficiency`) | Cột |
| `normalized_skills` | `skills.canonical_name` qua `job_skills.skill_id` | Cột |
| `source_type`, `is_demo` | Dòng nhãn "Dữ liệu mô phỏng phục vụ đồ án – không phải thông báo tuyển dụng chính thức" ở cuối `description` | Văn bản |
| `source_url`, `collected_at` | — | Chỉ JSON (đều là `null` vì không có nguồn thật) |
| `published_at`, `deadline` | `published_at`, `expires_at` | Cột. Migration tính lại theo thời điểm chạy để tin còn hạn. |
| `status` = `active` | `status = 'PUBLISHED'` | Cột |
| `role_family` | — | Chỉ JSON (dùng làm nhãn trong bản đánh giá matching) |

**Field không có cột riêng:** `work_mode = Hybrid`, `vacancies`, `working_time`, `education_required`, `experience_max`, `source_type`, `is_demo`, `category`. Tất cả vẫn hiển thị trên trang chi tiết tin dưới dạng dòng chữ.

Nếu sau này cần lọc theo các field này, phương án là một migration bổ sung (PROPOSED, chưa làm):
- Thêm vào `job_postings` các cột `work_mode` VARCHAR(10) có CHECK ONSITE/HYBRID/REMOTE, `vacancies` SMALLINT, `is_demo` BOOLEAN DEFAULT FALSE.
- Thêm bảng `import_batches` (`id`, `name`, `source_type`, `created_at`) và cột `job_postings.import_batch_id` là FK có thể NULL.
- Rollback bằng `DROP COLUMN` / `DROP TABLE` trong `down`.
- Cần duyệt trước khi làm vì phải đổi entity, DTO và UI.
