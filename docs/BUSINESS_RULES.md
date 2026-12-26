# BUSINESS_RULES.md — SSCIP

> Trạng thái và quy tắc lấy từ code hiện tại (`backend/core/src/entities/index.ts`, các service). Không thêm status mới khi chưa có migration + cập nhật file này.

## 1. Role & tài khoản
| Role (code) | Ý nghĩa | Ghi chú |
|---|---|---|
| `STUDENT` | Sinh viên | đăng ký → `ACTIVE` |
| `BUSINESS` | Nhà tuyển dụng | đăng ký → `PENDING` cho tới khi Admin duyệt. UserStory v1.1 gọi là `EMPLOYER` (membership `OWNER`/`RECRUITER`) — **chưa đổi tên trong code**, xem OPEN_DECISIONS §9 |
| `ADMIN` | Quản trị | không đăng ký công khai |

User status: `PENDING → ACTIVE ⇄ LOCKED` (Admin đổi qua `PATCH /admin/users/:id/status`, có thông báo).
Đăng nhập: `LOCKED` → 403 "Account is locked"; email chưa xác thực → 403 "Email is not verified" (mặc định bật, chỉ tắt khi `REQUIRE_EMAIL_VERIFICATION=false`); `PENDING` → 403 "Account is waiting for approval"; sai mật khẩu → 401 chung.
Đăng ký (2026-12-19): email đã có tài khoản vẫn nhận **201** cùng dạng phản hồi `{status, emailVerified:false, mailSent}` (không còn `id`, không còn 409) để không lộ email nào đã đăng ký; chủ email nhận mail mã xác minh mới (tài khoản chưa xác minh) hoặc mail báo "đã có tài khoản" kèm link đăng nhập/quên mật khẩu. Tối đa 20 lần đăng ký/giờ/IP (429 + `Retry-After`).
Mật khẩu (đăng ký, đặt lại): 8–72 byte, có chữ và số, không thuộc danh sách mật khẩu phổ biến, không chứa phần tên của email (`auth/domain/password-policy.ts`).
Phiên: refresh token nằm trong cookie `sc_refresh` (httpOnly, SameSite=Strict, Path `/api/v1/auth`), không trả trong JSON cho trình duyệt. Refresh token đã thu hồi bị dùng lại sau 30 giây → thu hồi mọi phiên của tài khoản. Bộ đếm chống dò mật khẩu, giới hạn mail, đăng ký, upload CV dùng Redis khi có `REDIS_URL`.
Xác thực email (ST-22): mỗi tài khoản mới nhận link 1 lần dùng, hết hạn 24 h; DB chỉ lưu SHA-256 của token (`auth_tokens`).

## 2. CV
```mermaid
stateDiagram-v2
  [*] --> UPLOADED: POST versions (202)
  UPLOADED --> PARSING: AI nhận cv.uploaded
  PARSING --> PARSED
  PARSING --> FAILED
```
- Bắt buộc consent AI (`ai_consent_at`) trước upload, thiếu → **428**. Rút lại bằng `DELETE /cvs/consent` (CV đã tải giữ nguyên tới khi sinh viên xoá). Tối đa 30 lần upload/giờ/sinh viên (429).
- Mỗi đêm 03:30 xoá tệp dưới `cv/` cũ hơn 24 giờ mà không có dòng `cv_versions` nào trỏ tới (`CV_ORPHAN_CLEANUP=false` để tắt).
- Chỉ PDF, DOCX hoặc ảnh JPG/PNG (kiểm tra mimetype + đuôi file + magic bytes, phải khớp nhau) → sai **415**, thông báo nói rõ loại thật của tệp theo magic bytes (vd. "thực chất là ảnh JPG nhưng đặt đuôi .pdf", hoặc ảnh WEBP/AVIF/HEIC/GIF/BMP chưa hỗ trợ → hướng dẫn lưu lại PNG); > 10 MB → **413** (nâng từ 5 MB ngày 2026-11-26). Ảnh và PDF scan được đọc bằng OCR trong AI service (ADR-0007).
- Mỗi lần upload tạo version mới (`versionNo` tăng), lưu file + version + outbox trong 1 transaction.
- Chỉ chủ CV xem được; file chỉ qua signed URL 5 phút.
- Mỗi sinh viên có tối đa một CV đang hoạt động. Upload file mới tạo version mới trong CV đó; không tạo CV container thứ hai. Backend tuần tự hóa thao tác tạo theo account và trả `409` nếu đã tồn tại CV hoạt động.
- Chủ CV được đổi tên bằng `PATCH /cvs/:cvId` và xóa bằng `DELETE /cvs/:cvId`. Xóa là soft-delete (`deleted_at`): CV biến mất khỏi danh sách hoạt động, còn các version được giữ để không phá tham chiếu từ application/match history. Version của CV đã xóa không được dùng cho match/ứng tuyển mới; lịch sử cũ vẫn đọc được.
- Khi AI parse CV thành công, Core đồng bộ nội dung các mục trích nguyên văn trong CV vào `student_profiles.cv_facts` và kỹ năng có trong CV vào `student_skills`; chỉ giữ kỹ năng tìm thấy trong version mới nhất và lưu nguồn version. Cấp độ/số năm đã do sinh viên khai báo được giữ lại với kỹ năng còn xuất hiện; nếu CV có kỹ năng mới mà chưa khai báo mức độ thì proficiency để `NULL`, không tự gán cấp độ. Các trường định hướng `headline`, `field`, `location`, `summary` vẫn do sinh viên xác nhận, không suy ra từ CV.
- Kỹ năng trích từ CV chỉ là kỹ năng có trong từ điển `skills`/`skill_aliases` (Core sở hữu, AI cache 10 phút). Quét mục Kỹ năng/Ngoại ngữ với mọi key; mục Tóm tắt/Kinh nghiệm/Dự án/Chứng chỉ/Hoạt động chỉ với key ≥ 3 ký tự; không quét phần đầu CV (tên, liên hệ, địa chỉ). Kỹ năng ngoài từ điển bị bỏ qua — muốn nhận thêm thì bổ sung bằng migration hoặc alias ADMIN. CV đã parse trước khi bổ sung từ điển phải tải version mới để được parse lại.
- Nếu sinh viên không có CV version đã phân tích thuộc CV đang hoạt động, `/student/profile` hiển thị danh sách kỹ năng rỗng; FE chỉ hiển thị kỹ năng có `source_cv_version_id` khớp version parse mới nhất. Trang không hiển thị văn bản trích từ CV hay cấp độ kỹ năng. Dữ liệu seed cũ không được hiển thị như dữ liệu thực của sinh viên.
- Ứng tuyển chỉ được xác nhận sau khi Core tạo application thành công. FE đọc `GET /applications/me` để hiện “Đã ứng tuyển” và khóa nút; Core vẫn chặn đơn trùng và trả `409` làm nguồn chuẩn.
- Headline, chuyên ngành định hướng và địa điểm mong muốn là lựa chọn của sinh viên, không tự điền từ CV. Học vấn/kinh nghiệm/dự án/chứng chỉ cần hợp đồng trích xuất riêng có bằng chứng trước khi cập nhật vào hồ sơ.
- PII được che trước khi gửi LLM.

### 2a. Bảo vệ dữ liệu CV (2026-11-20, CV_PIPELINE_PLAN S1–S6)
- Văn bản CV gửi cho LLM **chỉ** là bản đã che (`parsed_data.masked`): bỏ hẳn phần đầu CV, mục Thông tin cá nhân và Người tham chiếu; che email, SĐT, CCCD/CMND, link mạng xã hội/GitHub, ngày sinh, địa chỉ, tên người sau nhãn (người hướng dẫn, người tham chiếu…) và họ tên chủ CV (cả dạng không dấu, đảo thứ tự). LLM Gateway che thêm một lần.
- `LLM_ALLOW_CV_CONTENT=false`: không gửi nội dung CV nào cho LLM (tóm tắt CV chỉ theo luật, trợ lý không nhận nội dung CV). Chỉ để `true` với dự án Gemini trả phí. **Từ 2026-11-28 mã nguồn mặc định `false`** (thiếu biến = tắt): gói Gemini miễn phí cho phép người của Google đọc dữ liệu gửi lên; Luật BVDLCN 91/2025/QH15 + Nghị định 356/2025/NĐ-CP (hiệu lực 01/01/2026).
- Tải lại đúng file cũ (cùng SHA-256, cùng sinh viên) → dùng lại kết quả đọc, không đọc lại / không gọi AI. Không bao giờ dùng chéo giữa sinh viên.
- Mỗi link tải CV được ghi `cv_access_logs` (ai, vai trò, đơn nào); sinh viên xem được nhà tuyển dụng nào đã mở CV.
- Thời hạn lưu: CV đã xoá quá `CV_RETENTION_DAYS` (mặc định 90) ngày → xoá file và văn bản trích (giữ dòng phiên bản cho lịch sử đơn), **trừ khi** còn đơn ứng tuyển dùng phiên bản đó chưa kết thúc hoặc thay đổi trong 90 ngày.
- File: PDF đọc tối đa `CV_MAX_PDF_PAGES` (10) trang; PDF khoá mật khẩu/hỏng → `FAILED` với lý do rõ; DOCX phải đúng cấu trúc Word (xem FEATURE_MAP). Ảnh JPG/PNG và PDF không có lớp chữ → OCR Tesseract (`vie+eng`, tối đa `CV_OCR_MAX_PAGES` = 3 trang); đọc được dưới 200 ký tự → `FAILED` kèm hướng dẫn chụp lại. Ảnh không bao giờ gửi cho LLM.

### 2c. Dữ liệu sinh viên tự khai (quyết định 2026-11-28)
- Học vấn / kinh nghiệm / chứng chỉ sinh viên sửa và xác nhận (`cv_confirmed_data`) và câu trả lời cho yêu cầu còn thiếu (`student_gap_answers`: Tôi có / Đang học / Chưa có + ghi chú) **chỉ để hiển thị**, luôn ghi "tự khai, chưa xác minh". OKF không nhận các dữ liệu này; điểm và thứ hạng không đổi. Lý do: OKF dựa trên bằng chứng (mức tự khai `DECLARED` chỉ giới hạn mức trần, không nâng điểm sàn); tự khai tăng điểm sẽ bị lợi dụng và làm hỏng thứ hạng HR thấy.
- Muốn tăng điểm: bổ sung vào CV rồi tải lại, hoặc làm bài đánh giá kỹ năng (mức `ASSESSED`).
- HR chỉ thấy câu trả lời của sinh viên đã ứng tuyển vào tin của mình (trang chi tiết ứng viên), chỉ các yêu cầu còn thiếu của tin đó.

### 2d. Nhiều tài khoản HR cho một doanh nghiệp (2026-11-28, migration 0038)
- `company_members`: mỗi tài khoản HR thuộc tối đa 1 doanh nghiệp; OWNER = tài khoản đăng ký doanh nghiệp, MEMBER = đồng nghiệp được mời. Tối đa 10 tài khoản/doanh nghiệp.
- Mọi thành viên quản lý tin, ứng viên, phỏng vấn của doanh nghiệp. Chỉ OWNER sửa hồ sơ công ty, mời và gỡ thành viên.
- Mời: tạo tài khoản BUSINESS đang hoạt động + liên kết đặt mật khẩu (1 giờ, dùng 1 lần), như tài khoản Admin tạo. Gỡ: xoá khỏi doanh nghiệp, **khoá** tài khoản và thu hồi mọi phiên ngay. Cả hai ghi audit (`COMPANY_MEMBER_ADD/REMOVE`, vai trò BUSINESS).
- Thông báo "có đơn ứng tuyển mới" và kết quả duyệt tin gửi tới mọi tài khoản HR đang hoạt động của doanh nghiệp.

## 2b. Trình độ kỹ năng & đánh giá (module competency)
Bốn loại dữ liệu tách riêng, không suy ra lẫn nhau:
| Dữ liệu | Lưu ở | Ý nghĩa |
|---|---|---|
| Skill phát hiện từ CV + `cv_skills.confidence` | `cv_skills`, `student_skills.source_cv_version_id` | Kỹ năng xuất hiện trong CV. Confidence là độ tin cậy trích xuất, **không phải** trình độ |
| Level khai báo | `student_skills.proficiency` + `proficiency_source` (`SELF_REPORTED` / `LEGACY`) | Sinh viên tự khai hoặc dữ liệu cũ/seed. Hiển thị "Tự khai báo" / "Chưa xác minh", không bao giờ là "đã xác minh" |
| Level đã đánh giá | `skill_assessment_attempts` (`GRADED` + `ASSESSED`) | 0–5 theo rubric có version; attempt hợp lệ mới nhất là level hiện tại |
| Tiến độ học | `learning_progress` (`NOT_STARTED` / `IN_PROGRESS` / `READY`) | Không bao giờ làm đổi level |

- `NOT_ASSESSED` ≠ level 0: chưa có dữ liệu thì hiển thị "Chưa đánh giá", không hiển thị 0/5. Level 0 chỉ có khi đã làm bài và chưa đạt nhóm Level 1.
- Attempt: `IN_PROGRESS → GRADED | EXPIRED`. Chấm một lần trong transaction có khoá dòng; nộp lại khi đã `GRADED` trả kết quả cũ. Quá hạn + 2 phút → `EXPIRED`, không chấm. Attempt cũ không bị sửa hay xoá; xoá CV không xoá attempt.
- Chấm điểm (`domain/assessment-scoring.ts`): câu chọn đáp án chấm theo đáp án lưu ở Core; Level = mức L cao nhất mà mọi nhóm Level 1..L đạt `pass_ratio`; nhóm có ít hơn `min_questions_per_level` câu không đạt được. Trả lời dưới `min_answered_ratio` hoặc nhóm Level 1 quá ít câu → `INSUFFICIENT_DATA`, level null. Confidence = độ phủ × độ nhất quán, chặn `max_confidence` **[TO BE CALIBRATED]**. LLM không tham gia chấm.
- Không trả đáp án đúng cho client (kể cả sau khi chấm) để đánh giá lại còn ý nghĩa. Tối đa `max_attempts_per_day` lần/skill/24 giờ.
- CV sync giữ `proficiency` NULL cho kỹ năng mới và chép `proficiency_source` cùng level cũ. Match/OKF vẫn đọc `student_skills.proficiency` như trước; level đánh giá **chưa** đưa vào Match (quyết định sau MVP).
- Rubric mới = version mới (`csharp-r2`), không sửa câu của version đã có attempt.
- **Phạm vi = CV hiện tại.** Trang đánh giá, hồ sơ và lộ trình chỉ dùng kỹ năng của version CV đang đồng bộ trong hồ sơ (`student_profiles.cv_source_version_id`). Bài đánh giá và tiến độ học trước thời điểm tạo CV hiện tại (CV đã xoá, CV của người khác trên cùng tài khoản demo) vẫn nằm trong lịch sử nhưng không được tính.
- **Lộ trình v2:** tính lại mỗi lần mở. Kỹ năng tin yêu cầu → `NEEDS_ASSESSMENT` (có trong CV, chưa đánh giá: đánh giá trước), `TO_LEARN` (không có trong CV hoặc đánh giá dưới mục tiêu), `ACHIEVED` (chỉ khi bài đánh giá đạt mục tiêu). Sinh viên tự đánh dấu tiến độ; "Đã học xong" (`READY`) dẫn tới đánh giá lại, không tự thành "đã đạt".
- Kế hoạch học AI: một bản cho mỗi (kỹ năng, level mục tiêu), dùng chung; chỉ gửi tên/nhóm kỹ năng và level; không chấp nhận đường link (tránh link bịa).
- Thông tin từ CV trên hồ sơ và ngữ cảnh của Trợ lý AI chỉ lấy từ CV hiện tại. Gửi nội dung CV (đã bỏ mục đầu, che PII) cho LLM để sắp xếp thông tin và trả lời trợ lý nằm trong phạm vi thông báo xử lý AI mà sinh viên đã đồng ý trước khi tải CV (ST-20).
- **Mọi kỹ năng trong CV đều đánh giá được.** Kỹ năng chưa có rubric do người soạn (`origin = CURATED`) được AI Service tạo bộ câu hỏi ở lần đánh giá đầu tiên (`origin = AI_GENERATED`, dùng chung cho mọi sinh viên): Gemini soạn 4 câu/level, một lượt Gemini độc lập giải lại không kèm đáp án, chỉ giữ câu có đáp án trùng khớp, tối đa 3 câu/level; Level 1 thiếu câu → không tạo bài (503, thử lại). Core vẫn chấm theo đáp án lưu ở server. Bộ AI chưa duyệt: `max_confidence = 0.6` và UI ghi rõ "do AI tạo, chưa được giảng viên duyệt"; người duyệt đặt `reviewed_at`. Tắt bằng `ASSESSMENT_AI_GENERATION=false` (khi đó chỉ skill có rubric mới đánh giá được). Prompt chỉ chứa tên + nhóm kỹ năng, không có dữ liệu cá nhân.

## 3. Job posting
```mermaid
stateDiagram-v2
  [*] --> PENDING: Employer tạo
  PENDING --> PUBLISHED: Admin duyệt (publishedAt)
  PENDING --> REJECTED: Admin từ chối
  PUBLISHED --> CLOSED: Employer đóng / hết hạn
  PENDING --> CLOSED: Employer đóng
```
- `DRAFT` có trong type nhưng chưa dùng.
- Chỉ job `PUBLISHED` và chưa hết hạn mới hiện ở search/detail công khai.
- Admin chỉ duyệt được job `PENDING` (khác → 422).
- Sửa job `PUBLISHED` mà nội dung đổi (`contentHash`) → phát `job.updated`. Có phải duyệt lại không: **OPEN_DECISIONS §5 (D-1)**.
- `salaryMin ≤ salaryMax` (422). Chỉ công ty sở hữu mới sửa/đóng (403).
- Cấp bậc (`job_type`): `INTERNSHIP | FRESHER | PART_TIME | JUNIOR | MIDDLE | SENIOR` (JUNIOR/MIDDLE/SENIOR thêm 2026-11-25, migration 0022). Nguồn chuẩn: `JOB_TYPES` trong `jobs/domain/job-rules.ts`.

## 3a. Nhóm ngành (ADR-0008, 2026-11-26)
- 10 nhóm ngành; nguồn chuẩn `SECTORS` trong `jobs/domain/sectors.ts`. Ngành (`field`) của tin thuộc một nhóm qua bảng `job_field_sectors`; ngành không có trong bảng là một nhóm riêng.
- Mỗi kỹ năng có `sector` (NULL = dùng cho mọi ngành, không quyết định ngành của CV).
- **Ngành của CV** = nhóm nhiều kỹ năng nhất trong CV, cộng mọi nhóm chiếm ≥ 30 % số kỹ năng chuyên ngành. CV không có kỹ năng chuyên ngành → nhóm của "Lĩnh vực" trong hồ sơ. Không có cả hai → không gợi ý việc, không lập lộ trình theo tin đang mở (báo cho sinh viên lý do).
- CV là bằng chứng: hồ sơ ghi "Công nghệ thông tin" nhưng CV là bác sĩ → gợi ý việc ngành Y tế - Dược.
- "Việc phù hợp với bạn", lộ trình học (khi chưa chọn việc cụ thể) và ngữ cảnh Trợ lý AI chỉ dùng tin cùng ngành. % phù hợp vẫn là điểm OKF, không cộng/trừ theo ngành.
- Mục trong phần Kỹ năng của CV mà từ điển chưa có: hiện nguyên văn ở hồ sơ, không dùng để tính % phù hợp.

## 4. Company
`verification_status`: `PENDING → VERIFIED | REJECTED`. Công ty được tạo `PENDING` lúc nhà tuyển dụng đăng ký. Hai cách duyệt, cùng kết quả: Admin `APPROVE` tài khoản (`PATCH /admin/users/:id/status`) hoặc `APPROVE` công ty (`PATCH /admin/companies/:id/verification`) → công ty `VERIFIED` (`verified_at`) và tài khoản chủ `ACTIVE`. `REJECT` công ty → `REJECTED`, tài khoản chủ giữ `PENDING` (không đăng nhập được) — xem OPEN_DECISIONS §11. Chỉ duyệt công ty `PENDING` (422). Trang chủ chỉ hiện công ty `VERIFIED`.

## 5. Application
```mermaid
stateDiagram-v2
  [*] --> SUBMITTED: Student nộp
  SUBMITTED --> UNDER_REVIEW: HR
  SUBMITTED --> REJECTED: HR
  UNDER_REVIEW --> INTERVIEW: HR
  UNDER_REVIEW --> ACCEPTED: HR
  UNDER_REVIEW --> REJECTED: HR
  INTERVIEW --> ACCEPTED: HR
  INTERVIEW --> REJECTED: HR
  SUBMITTED --> WITHDRAWN: Student
  UNDER_REVIEW --> WITHDRAWN: Student
```
- Nguồn chuẩn: `applications/status-machine.ts` (`HR_TRANSITIONS`, `STUDENT_WITHDRAWABLE`, `canHrMove`). FE **không** tự định nghĩa lại — dùng bản sao read-only trong `features/applicants/utils` sinh từ đây hoặc API trả `allowedTransitions` (đề xuất).
- Nộp đơn: job `PUBLISHED` chưa hết hạn (422), CV version thuộc student (403), mỗi job 1 đơn (409). `matchScore` lấy từ `match_results` SUCCESS mới nhất (có thể null).
- Đổi status: optimistic (`WHERE status = cũ`) → 409 nếu bị đổi đồng thời; ghi history + outbox `application.status_changed`.
- HR không thấy đơn `WITHDRAWN` (danh sách và chi tiết → 404).
- API trả `allowedTransitions` (HR) và `canWithdraw` (student) sinh từ status machine — FE không tự định nghĩa lại.
- Sang trạng thái cuối (`ACCEPTED | REJECTED | WITHDRAWN`) → huỷ các phỏng vấn `SCHEDULED | RESCHEDULED` của đơn trong cùng transaction.

## 5c. Dashboard & bảng ATS của HR (2026-11-27)
- Mọi số trên Dashboard tính từ dữ liệu của công ty HR (`companies.findMine`), không tính đơn `WITHDRAWN`; kỳ 7/30/90 ngày, mặc định 30.
- "Hồ sơ phù hợp" = đơn có `match_score ≥ GOOD_FIT_SCORE` = **70** (`jobs/domain/fit.ts`, trùng ngưỡng xanh `scoreTone`) — **[CẦN XÁC NHẬN]** với OPEN_DECISIONS §1.
- Phễu: applied = mọi đơn; reviewed/interviewed/hired = đơn đã từng ở bước đó hoặc sau; rejected tách riêng.
- Bảng ATS/Kanban chỉ dùng 5 trạng thái của §5; chỉ đổi theo `allowedTransitions`; điểm AI không bao giờ tự đổi trạng thái hay tự loại.
- Xếp hạng AI theo tin: chỉ đơn chưa rút; ứng viên dữ liệu `INSUFFICIENT` tách nhóm riêng, không xếp thứ hạng.
- Nháp tin tuyển dụng lưu trên máy chủ (bảng `job_drafts`, `GET/PUT/DELETE /companies/me/job-draft`); xoá khi gửi duyệt thành công.

## 5d. Tri thức đa ngành (2026-11-27, `docs/UNIVERSAL_CAREER_TAXONOMY.md`)
- Ngành là dữ liệu (`industries`); Admin thêm/tắt ngành, không sửa code. Danh sách trong code chỉ là dự phòng khi chưa đọc được bảng.
- Tên gọi khác = **cùng một kỹ năng**. Hai thuật ngữ cùng lĩnh vực nhưng khác nghĩa phải là quan hệ (IMPLIES/SIMILAR), không phải tên gọi khác.
- Quan hệ và cây chuyên môn không bao giờ làm một kỹ năng "phù hợp". PREREQUISITE chỉ dùng cho lộ trình. Cùng lĩnh vực chỉ dùng để mở rộng tìm kiếm.
- Kỹ năng dùng chung (`sector` NULL) không xếp một người vào nghề khác.
- Thuật ngữ chưa biết → đề xuất cho Admin. Không tự tạo kỹ năng hay quan hệ.
- Ngành có `requires_content_review` (mặc định Y tế - Dược, Luật - Pháp lý, Kế toán - Tài chính): bộ câu hỏi AI sinh lưu DRAFT, không phục vụ trước khi Admin duyệt. Kết quả trắc nghiệm không phải chứng chỉ nghề nghiệp.
- Giao diện (sinh viên và HR): một điểm + 3 nhóm kỹ năng màu; không hiện level 1–5, khoảng điểm, độ bao phủ (`UI_UX_DESIGN_SYSTEM.md` §8). Engine vẫn tính như cũ.
- Mọi thay đổi tri thức qua Admin ghi `knowledge_audit_logs`.

## 5b. Interview (HR-09)
```mermaid
stateDiagram-v2
  [*] --> SCHEDULED: HR tạo (đơn ở INTERVIEW; UNDER_REVIEW tự chuyển INTERVIEW)
  SCHEDULED --> RESCHEDULED: HR đổi lịch
  RESCHEDULED --> RESCHEDULED: HR đổi lịch
  SCHEDULED --> CANCELLED: HR huỷ / đơn kết thúc
  RESCHEDULED --> CANCELLED: HR huỷ / đơn kết thúc
  SCHEDULED --> DONE: HR hoàn tất (sau giờ hẹn)
  RESCHEDULED --> DONE: HR hoàn tất (sau giờ hẹn)
```
- Nguồn chuẩn: `interviews/domain/interview-rules.ts`. Giờ hẹn phải ở tương lai (422); 15–480 phút; mỗi đơn tối đa 1 lịch chưa diễn ra (409).
- Chỉ HR của công ty sở hữu tin; student chỉ xem lịch của mình. Mỗi thay đổi → thông báo cho ứng viên.
- Đồng bộ Google Calendar (HR-09.2), nhắc lịch 24 h (P-11): chưa làm (`calendar_event_id`, `reminder_sent_at` đã có cột).

## 6. Match Score
- Kết quả `match_results.status`: `SUCCESS | NO_RESULT | FAILED`.
- Cache theo (cv version, job, job revision, model version).
- Kết quả từ stub mang nhãn `STUB-NOT-OKF` — UI phải hiển thị rõ là "dữ liệu thử nghiệm".
- Thang điểm: OPEN_DECISIONS §1. UI dùng `displayScore`.

## 7. Notification
Tạo từ sự kiện (cv.parsed, application.status_changed, account status...). Người dùng chỉ đọc/đánh dấu đã đọc thông báo của mình.

## 8. Permission matrix
| Hành động | Guest | STUDENT | BUSINESS | ADMIN |
|---|:-:|:-:|:-:|:-:|
| Xem/tìm job PUBLISHED | ✓ | ✓ | ✓ | ✓ |
| Hồ sơ, skill, CV, consent của mình | | ✓ | | |
| Bookmark job | | ✓ | | |
| Xem Match Score | | ✓ | | |
| Nộp / rút đơn | | ✓ | | |
| Sửa thông tin công ty của mình | | | ✓ | |
| Tạo / sửa / đóng job của công ty mình | | | ✓ | |
| Xem đơn & đổi status (job của mình) | | | ✓ | |
| Đặt / đổi / huỷ lịch phỏng vấn (đơn của job mình) | | | ✓ | |
| Xem lịch phỏng vấn của mình | | ✓ | | |
| Quản lý user, duyệt job/công ty, thống kê, AI logs | | | | ✓ |
| Thông báo của mình | | ✓ | ✓ | ✓ |

## 9. Predicate có tên (dùng chung tên ở FE và BE)
| Predicate | Điều kiện |
|---|---|
| `isJobOpen(job)` | `status === 'PUBLISHED'` và (`!expiresAt` hoặc `expiresAt > now`) |
| `canApply(job, hasApplied)` | `isJobOpen(job) && !hasApplied` |
| `canWithdraw(app)` | `STUDENT_WITHDRAWABLE.includes(app.status)` |
| `canHrMove(from, to)` | theo `HR_TRANSITIONS` |
| `canEditJob(job)` | `status !== 'CLOSED'` và thuộc công ty |
| `canModerateJob(job)` | `status === 'PENDING'` |
| `canUploadCv(profile)` | `aiConsentAt != null` |
| `isFinalApplicationStatus(s)` | `ACCEPTED | REJECTED | WITHDRAWN` |
| `canScheduleInterview(app)` | `app.status === 'INTERVIEW'` |
| `canReschedule(i)` / `canCancel(i)` | `i.status` ∈ `SCHEDULED | RESCHEDULED` |
| `canComplete(i)` | đang hoạt động và `scheduledAt ≤ now` |

## Tìm ứng viên (Verified Hiring trụ 3)
- SV chỉ xuất hiện khi tự bật "Cho phép nhà tuyển dụng tìm thấy" (đồng ý, Luật 91/2025/QH15); tắt thì biến mất ngay khỏi kết quả.
- NTD chỉ thấy mã ẩn danh theo từng tin, điểm OKF, độ tin cậy, kỹ năng khớp/thiếu. Danh tính hiện khi lời mời `ACCEPTED` hoặc SV đã ứng tuyển tin đó.
- Lời mời: `PENDING → ACCEPTED | DECLINED`, trả lời một lần; chỉ mời vào tin `PUBLISHED`; một lời mời cho mỗi (tin, SV).
