# 02 — Functional Audit (Phase 2)

Phiên bản kiểm: nhánh `feature/career-intelligence-platform`, HEAD `9239bc3` + thay đổi chưa commit s28–s30, **đã build
và deploy lên máy dev lúc 2026-12-06 09:15** (`_check/admin-m1/run.log`). Quy ước trạng thái theo đề bài.

Nguồn bằng chứng (mã `E-xx` trỏ tới `13_MASTER_EVIDENCE_REGISTER.csv`):
- **E-RT**: kiểm thử API/UI thật hôm nay 2026-12-06 09:38–09:45 bằng trình duyệt trên `localhost:3000`, tài khoản demo.
- **E-TC**: lượt chạy 179 test case thủ công 2026-12-03 (`C1SE.100-TestCase_SCIP_ver1.1.xlsx`).
- **E-E2E**: `scripts/e2e/career-intelligence-smoke.mjs` 33/33 (2026-11-27).
- **E-SMK**: `_check/sscip-smoke.ps1` 28/28 PASS (2026-12-06 09:14).
- **E-CC**: TC-CV-CONCURRENT-001 (2026-11-28) PASS.
- **E-UT**: test tự động (Core 321/321, AI 125 chọn lọc) trong pipeline 2026-12-06.

"VERIFIED WORKING" chỉ dùng khi có bằng chứng chạy thật (E-RT, E-TC, E-E2E, E-SMK, E-CC). Có code + unit test nhưng
chưa chạy trên web = "IMPLEMENTED — NOT VERIFIED".

## 1. Functionality Audit Matrix

| Role | Feature | User Story | UI | API | Database | Test Evidence | Status | Issue | Severity |
|---|---|---|---|---|---|---|---|---|---|
| Guest | Trang chủ, việc làm công khai | US-GU01 | `/`, `/jobs` | `GET /home/summary`, `GET /jobs` | `job_postings` | E-TC, E-SMK (jobs list) | VERIFIED WORKING | — | — |
| Guest | Đăng ký (Student / Business) | US-GU02 | `/register` | `POST /auth/register` | `users`, `companies` (PENDING) | E-TC (UM) | VERIFIED WORKING | Sinh viên ACTIVE ngay, chưa bắt buộc xác thực email (quyết định nhóm) | Low |
| All | Đăng nhập, refresh, đăng xuất | US-RU01/02 | `/login` | `/auth/login, refresh, logout` | `refresh_tokens` | E-SMK (3 vai trò), E-RT | VERIFIED WORKING | — | — |
| All | Chặn dò mật khẩu | (BE-1 task) | — | `LoginThrottle` | RAM | E-SMK: 5×401 rồi 429 | VERIFIED WORKING | Bộ đếm trong RAM 1 tiến trình | Low |
| All | Quên / đặt lại mật khẩu | — | `/forgot-password` | `forgot-password`, `reset-password` | `auth_tokens` | E-TC | VERIFIED WORKING | Không giới hạn tần suất gửi mail (SEC-06) | Medium |
| Student | Hồ sơ cá nhân | US-ST01 | `/student/profile` | `GET/PUT /students/me/profile` | `student_profiles` | E-TC, E-SMK | VERIFIED WORKING | — | — |
| Student | Nguyện vọng lương / cấp bậc / hình thức (TC-UM-17) | US-ST01 | form "Mong muốn công việc" | `PUT /students/me/profile` | 0039 cột + CHECK | E-RT: min 15tr > max 10tr → 400 + thông báo đúng, dữ liệu không đổi; `careerLevel` sai → 400 | VERIFIED WORKING (API); UI form NOT VERIFIED bằng tay | — | — |
| Student | Upload CV, phiên bản CV | US-ST02 | `/student/cv` | `POST /cvs/:id/versions` (202) | `cvs`, `cv_versions`, MinIO | E-CC (8 file đồng thời, version_no không trùng), E-TC | VERIFIED WORKING | Chỉ 1 CV đang dùng / sinh viên, nhiều phiên bản | — |
| Student | Consent trước khi xử lý AI | US-ST02 | dialog | `POST /cvs/consent`, 428 nếu chưa | `student_profiles.ai_consent_at` | E-TC | VERIFIED WORKING | — | — |
| Student | OCR (ảnh, PDF scan) | US-ST02 | — | AI `ocr.py` (Tesseract vie+eng) | — | Unit `test_ocr.py`; E-TC (CV) | IMPLEMENTED — NOT VERIFIED trên CV scan nhiều cột | CV scan nhiều cột đọc thành một khối | Medium |
| Student | Parse CV nhiều cột, phủ định | US-ST02 | — | `cv_parser.py` PARSER_VERSION 4 | `cv_versions.parsed_data` | E-E2E (CV bác sĩ 2 cột), test `test_cv_layout.py`, `test_cv_negation.py` | VERIFIED WORKING (PDF chữ 1 trang 2 cột); PARTIALLY cho nhiều trang | CV nhiều trang 2 cột | Medium |
| Student | Xem lại / xác nhận dữ liệu CV (TC-CV-16) | US-ST01/02 | `/student/profile/cv-review` | `GET/PUT /students/me/cv-review` | `cv_confirmed_data` (0035) | E-RT: GET 200 (ai, saved, rowVersion); PUT không chạy để không sửa dữ liệu CV của tài khoản demo | IMPLEMENTED — NOT VERIFIED (bước sửa + lưu) | Cần chạy tay | — |
| Student | Phân tích CV (highlights) | — | `/student/cv` | `GET /students/me/cv-highlights` | `parsed_data.highlightsStatus` | E-SMK (cv highlights) | VERIFIED WORKING (dạng RULES) | Không có 4 điểm riêng (TC-AI-03); LLM tóm tắt tắt theo cấu hình `LLM_ALLOW_CV_CONTENT=false` → SKIPPED là đúng thiết kế | Low |
| Student | Tìm, lọc việc làm | US-ST03 | `/jobs` | `GET /jobs` (q, sector, location, jobType, sort, page) | `job_postings` | E-TC (JB) | VERIFIED WORKING | — | — |
| Student | Gợi ý việc + điểm OKF | US-ST04 | tab "Phù hợp với CV" | `GET /match/recommended` | `match_results`, Redis | E-SMK, E-E2E, E-RT (10 việc) | VERIFIED WORKING | — | — |
| Student | Việc nổi bật màu vàng (mới) | — | `/jobs` "Nổi bật cho bạn", thẻ ★ | dùng `match/recommended` | — | E-RT: 1 khối + 5 thẻ "Phù hợp CV của bạn"; ảnh `evidence/2026-12-06_jobs_featured-for-cv.jpg` | VERIFIED WORKING (desktop 1 khung hình) | Chưa kiểm 375 px | Low |
| Student | Giải thích điểm (khoảng, độ phủ, điều kiện) | US-ST04 | chi tiết tin | `GET /match` | `match_results.explanation` | E-E2E, E-TC | VERIFIED WORKING | — | — |
| Student | Phản hồi điểm (TC-JB-11) | — | chi tiết tin | `POST/GET /match/feedback` | `ai_feedback` (0039) | E-RT: chưa có → POST TOO_HIGH 200 → lưu; rating sai 400; tin không có điểm 409 | VERIFIED WORKING (API); nút UI NOT VERIFIED bằng tay | — | — |
| Student | Skill gap, lộ trình, kế hoạch học | US-ST05 | `/roadmap` | `students/me/roadmap*` | `skill_roadmap*`, `learning_progress` | E-SMK (roadmap), E-TC (SG 19/19) | VERIFIED WORKING | `GET …/plan` có tác dụng phụ (xếp việc AI) | Low |
| Student | Đánh giá năng lực | — | `/assessments` | `students/me/assessments*` | `skill_assessment_*` | E-TC, E-SMK (skill levels) | VERIFIED WORKING | Tạo bộ câu hỏi AI lỗi 18 % trong 30 ngày | Low |
| Student | Bản đồ nghề (DNA, mobility, radar, what-if) | — | `/career` | `students/me/career/*`, `POST /match/simulate` | — | E-TC, perf 12-06 | VERIFIED WORKING | — | — |
| Student | Lưu tin (bookmark) | — | ♥ trên thẻ | `POST/DELETE /jobs/:id/bookmark` | `bookmarks` | E-RT: lưu 204, lưu lại lần 2 204 (không trùng), danh sách có `savedAt`, bỏ lưu → 0 | VERIFIED WORKING | — | — |
| Student | Việc đã lưu ở Tổng quan + trang riêng (mới) | — | `/student`, `/student/saved` | `GET /students/me/bookmarks` | — | E-RT: khối "Việc đã lưu" có trên Tổng quan | VERIFIED WORKING (hiển thị); lọc/sắp xếp NOT VERIFIED | — | — |
| Student | Ứng tuyển, rút đơn, theo dõi | US-ST06/07 | chi tiết tin, `/applications` | `POST /applications`, `/applications/me`, withdraw | `applications` (cv_version_id) | E-TC (AP), E-E2E | VERIFIED WORKING | — | — |
| Student | Thông báo | — | chuông | `GET /notifications*` | `notifications` | E-TC | VERIFIED WORKING | — | — |
| Student | Trợ lý AI | — | `/assistant` | `POST /assistant/chat` | `assistant_*` | E-TC; nhật ký 25 lượt OK / 2 lỗi (30 ngày) | VERIFIED WORKING | Phụ thuộc Gemini | Low |
| Student | Hồ sơ công khai (Skill Passport) | — | `/p/:slug` | `public/profiles/:slug` | `student_profiles.public_*` | E-SMK: bật → xem được không đăng nhập; tắt → 404 | VERIFIED WORKING | — | — |
| HR | Hồ sơ doanh nghiệp | US-BU01 | `/employer/company` | `GET/PUT /companies/me` | `companies` | E-TC | VERIFIED WORKING | Chỉ OWNER sửa | — |
| HR | Nhiều HR / công ty | — | `/employer/company` | `companies/me/members` | `company_members` (0038) | s19 thử thật 12-01 | VERIFIED WORKING (mời, gỡ, trùng 409, tự gỡ 400) | TC-UM-38/39, TC-AP-26 Not run | Low |
| HR | Đăng tin 7 bước, sửa, đóng | US-BU02 | `/employer/jobs/*` | `companies/me/jobs` | `job_postings`, `job_skills`, `job_qualifications` | E-TC, E-SMK (hr jobs) | VERIFIED WORKING | — | — |
| HR | Bản nháp tin trên server (TC-JB-17) | US-BU02 | wizard | `GET/PUT/DELETE /companies/me/job-draft` | `job_drafts` (0039) | E-RT: lưu nháp → xoá toàn bộ phiên trình duyệt → đăng nhập lại → banner "Có bản nháp … (bước 3)" → Tiếp tục mở đúng "Bước 3/7" | VERIFIED WORKING (cùng máy, phiên mới; chưa thử máy thứ hai) | Bản nháp > 100 KB trả 500 thay vì 400/413 (D-02) | Low |
| HR | Phân tích JD bằng AI | — | wizard bước kỹ năng | `POST /companies/me/jobs/analyze` | — | E-TC | VERIFIED WORKING | — | — |
| HR | Danh sách ứng viên, ATS, đổi trạng thái | US-BU03/05 | `/employer/applicants` | `companies/me/applications`, `PATCH applications/:id/status` | `application_status_history` | E-TC, E-SMK (applicants) | VERIFIED WORKING | — | — |
| HR | Xếp hạng + so sánh ứng viên | US-BU04 | `/employer/ranking` | `companies/me/jobs/:id/ranking`, `talent` | `match_results` | E-E2E, E-TC | VERIFIED WORKING | — | — |
| HR | Tìm ứng viên (opt-in), mời | — | `/employer/talent` | `companies/me/talent/search`, invite | `talent_invitations` | E-SMK (talent search) | VERIFIED WORKING | — | — |
| HR | Lịch phỏng vấn | — | `/employer/interviews` | `companies/me/interviews*` | `interviews` | E-TC | VERIFIED WORKING | — | — |
| Admin | Dashboard số liệu | US-AD01 | `/admin` | `GET /admin/stats` | nhiều bảng | E-SMK | VERIFIED WORKING (API trả số); độ chính xác từng số NOT VERIFIED bằng đối chiếu SQL | — | Low |
| Admin | Quản lý tài khoản, xoá mềm hàng loạt | US-AD01 | `/admin/users` | `admin/users*` | `users.deleted_at`, `admin_audit_logs` | E-RT: 37/37 tài khoản test xoá mềm (bulk) | VERIFIED WORKING | — | — |
| Admin | Duyệt doanh nghiệp, kiểm duyệt tin | US-AD02 | `/admin/companies`, `/admin/moderation`, `/admin/jobs` | `admin/companies*`, `admin/jobs*` | `moderation_records` | E-TC, E-SMK (jobs pending) | VERIFIED WORKING | TC-AD-24 Not run | Low |
| Admin | Tri thức (ngành, kỹ năng, quan hệ) | — | `/admin/knowledge` | `admin/knowledge/*` (28 route) | `skills`, `skill_relations`, `career_nodes`… | E-TC | VERIFIED WORKING | — | — |
| Admin | Vận hành AI, hàng đợi, thử đọc lại CV | — | `/admin/ai-ops` | `admin/ai-ops*`, `admin/queues` | — | E-SMK (ai-logs, queues), E-RT | VERIFIED WORKING | DLQ `ai.assessment-bank` có 1 tin | Low |
| Admin | Danh mục model AI (TC-AI-08) | — | `/admin/ai-ops` | `POST/GET admin/ai-ops/models`, retire | `ai_model_registry` (0039) | E-RT: dữ liệu ca test → 201; lặp lại → 409 đúng thông báo; nhật ký `AI_MODEL_REGISTER` SUCCESS; ảnh `evidence/2026-12-06_admin-ai-ops_model-registry.jpg` | VERIFIED WORKING với dữ liệu của ca test | **D-01**: prompt version dạng `cv-highlights@2` bị từ chối 400 — FIXED s32 (cho phép `@`, đối chiếu "đang chạy" theo cả prompt), chờ build | Medium |
| Admin | Prompt versioning thực tế | — | — | AI ghi `provider_model = model|prompt@n` | `ai_activity_logs` | E-RT: log có `gemini-3.5-flash-lite|cv-highlights@2`, `learning-plan@2`, `assessment-bank@1` | VERIFIED (ghi nhận phiên bản), không có quản lý phiên bản prompt ngoài code | — | — |
| Admin | Cấu hình OKF chỉ đọc | — | `/admin/ai-ops` | `admin/ai-ops/okf-config` | — | E-RT (hiện trọng số + quy tắc liên quan) | VERIFIED WORKING | — | — |
| Admin | Nhật ký kiểm toán | — | `/admin/audit-logs` | `admin/audit-logs` | `admin_audit_logs` | E-RT (lọc theo action) | VERIFIED WORKING | API chỉ nhận size 20/50/100 | — |
| Admin | Phản hồi điểm của sinh viên (mới) | — | `/admin/ai-ops` | `admin/ai-ops/match-feedback` | `ai_feedback` | E-RT: khối hiển thị | VERIFIED WORKING (hiển thị) | — | — |
| System | Đăng nhập Google/OAuth | (ngoài phạm vi US) | nút "Chưa hỗ trợ" | — | — | E-RT (nút ghi rõ chưa hỗ trợ) | OUT OF SCOPE | — | — |
| Student | 4 điểm phân tích CV (TC-AI-03) | — | — | — | — | E-TC Pending | MISSING | — | Low |

## 2. Kiểm tra theo luồng (mẫu đã chạy hôm nay)

| Luồng | UI → API → Validation → Authz → Logic → DB → Response → UI | Kết quả |
|---|---|---|
| Lương min > max | form → PUT profile → DTO (int, 0–2 tỷ) → STUDENT → `salaryRangeValid` → CHECK `chk_profiles_salary_range` → 400 "Mức lương tối đa…" → hiện dưới ô | API + DB không đổi: VERIFIED; hiển thị lỗi trên form: NOT VERIFIED bằng tay |
| Phản hồi điểm | nút → POST feedback → DTO (`IsIn`) → STUDENT → tìm `match_results` của CV hiện tại → upsert `uq_ai_feedback_user_result` → 200 → "Cảm ơn bạn" | VERIFIED (API); Duplicate request: upsert, không tạo dòng thứ hai (theo khoá duy nhất, chưa đếm dòng bằng SQL) |
| Nháp tin | Lưu → PUT draft → BUSINESS → `membership()` → upsert `job_drafts` → 200 → Phiên mới: GET → banner → Tiếp tục → bước 3 | VERIFIED; Unauthorized: không token 401, STUDENT 403 |
| Đăng ký model | form → POST → DTO regex → ADMIN → kiểm trùng + UNIQUE → audit trong cùng transaction → 201 / 409 | VERIFIED; D-01 |

## 3. Chưa kiểm (ghi rõ)

Loading/empty/error state của các trang mới chỉ kiểm bằng đọc code; concurrent request cho feedback/draft chưa thử;
refresh trang giữa chừng của wizard chỉ kiểm bằng phiên mới; UI mobile của các phần s30 chưa chụp.
