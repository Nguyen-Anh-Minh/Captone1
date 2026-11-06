# BUSINESS_RULES.md — SSCIP

> Trạng thái và quy tắc lấy từ code hiện tại (`backend/core/src/entities/index.ts`, các service). Không thêm status mới khi chưa có migration + cập nhật file này.

## 1. Role & tài khoản
| Role (code) | Ý nghĩa | Ghi chú |
|---|---|---|
| `STUDENT` | Sinh viên | đăng ký → `ACTIVE` |
| `BUSINESS` | Nhà tuyển dụng | đăng ký → `PENDING` cho tới khi Admin duyệt. UserStory v1.1 gọi là `EMPLOYER` (membership `OWNER`/`RECRUITER`) — **chưa đổi tên trong code**, xem OPEN_DECISIONS §9 |
| `ADMIN` | Quản trị | không đăng ký công khai |

User status: `PENDING → ACTIVE ⇄ LOCKED` (Admin đổi qua `PATCH /admin/users/:id/status`, có thông báo).
Đăng nhập: `LOCKED` → 403 "Account is locked"; email chưa xác thực (chỉ khi `REQUIRE_EMAIL_VERIFICATION=true`) → 403 "Email is not verified"; `PENDING` → 403 "Account is waiting for approval"; sai mật khẩu → 401 chung.
Xác thực email (ST-22): mỗi tài khoản mới nhận link 1 lần dùng, hết hạn 24 h; DB chỉ lưu SHA-256 của token (`auth_tokens`).

## 2. CV
```mermaid
stateDiagram-v2
  [*] --> UPLOADED: POST versions (202)
  UPLOADED --> PARSING: AI nhận cv.uploaded
  PARSING --> PARSED
  PARSING --> FAILED
```
- Bắt buộc consent AI (`ai_consent_at`) trước upload, thiếu → **428**.
- Chỉ PDF/DOCX (kiểm tra mimetype + magic bytes) → sai **415**; > 5 MB → **413**.
- Mỗi lần upload tạo version mới (`versionNo` tăng), lưu file + version + outbox trong 1 transaction.
- Chỉ chủ CV xem được; file chỉ qua signed URL 5 phút.
- Mỗi sinh viên có tối đa một CV đang hoạt động. Upload file mới tạo version mới trong CV đó; không tạo CV container thứ hai. Backend tuần tự hóa thao tác tạo theo account và trả `409` nếu đã tồn tại CV hoạt động.
- Chủ CV được đổi tên bằng `PATCH /cvs/:cvId` và xóa bằng `DELETE /cvs/:cvId`. Xóa là soft-delete (`deleted_at`): CV biến mất khỏi danh sách hoạt động, còn các version được giữ để không phá tham chiếu từ application/match history. Version của CV đã xóa không được dùng cho match/ứng tuyển mới; lịch sử cũ vẫn đọc được.
- Khi AI parse CV thành công, Core đồng bộ nội dung các mục trích nguyên văn trong CV vào `student_profiles.cv_facts` và kỹ năng có trong CV vào `student_skills`; chỉ giữ kỹ năng tìm thấy trong version mới nhất và lưu nguồn version. Cấp độ/số năm đã do sinh viên khai báo được giữ lại với kỹ năng còn xuất hiện; nếu CV có kỹ năng mới mà chưa khai báo mức độ thì proficiency để `NULL`, không tự gán cấp độ. Các trường định hướng `headline`, `field`, `location`, `summary` vẫn do sinh viên xác nhận, không suy ra từ CV.
- Nếu sinh viên không có CV version đã phân tích thuộc CV đang hoạt động, `/student/profile` hiển thị danh sách kỹ năng rỗng; FE chỉ hiển thị kỹ năng có `source_cv_version_id` khớp version parse mới nhất. Trang không hiển thị văn bản trích từ CV hay cấp độ kỹ năng. Dữ liệu seed cũ không được hiển thị như dữ liệu thực của sinh viên.
- Ứng tuyển chỉ được xác nhận sau khi Core tạo application thành công. FE đọc `GET /applications/me` để hiện “Đã ứng tuyển” và khóa nút; Core vẫn chặn đơn trùng và trả `409` làm nguồn chuẩn.
- Headline, chuyên ngành định hướng và địa điểm mong muốn là lựa chọn của sinh viên, không tự điền từ CV. Học vấn/kinh nghiệm/dự án/chứng chỉ cần hợp đồng trích xuất riêng có bằng chứng trước khi cập nhật vào hồ sơ.
- PII được che trước khi gửi LLM.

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
