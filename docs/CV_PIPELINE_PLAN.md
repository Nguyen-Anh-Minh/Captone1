# Kế hoạch: hiệu suất xử lý CV & bảo mật dữ liệu ứng viên

> Trạng thái: **ĐÃ CÀI ĐẶT 2026-11-20** (12/12 task, xem §7 cho phần làm khác kế hoạch). Chưa chạy trên Docker/Gemini thật.
> Phạm vi: 6 mục hiệu suất (P1–P6) + 6 mục bảo mật (S1–S6).

## 0. Hiện trạng (đã đối chiếu code, 2026-11-13)

| Bước | Cách chạy hiện nay | Người dùng chờ? |
|---|---|---|
| Upload CV | `POST /cvs/:id/versions` → 202, outbox `cv.uploaded` → RabbitMQ (`ai.cv-uploaded`, có DLQ) | Không |
| Đọc CV + tách kỹ năng | AI consumer, rule-based, không gọi LLM → `cv.parsed` → Core đồng bộ hồ sơ + thông báo | Không |
| Tóm tắt CV (highlights) | Tạo **khi mở trang Hồ sơ lần đầu**: Core gọi HTTP đồng bộ sang AI → Gemini (timeout 120 s), lưu vào `cv_versions.parsed_data.highlights` | **Có, ~30–120 s** |
| Bộ câu đánh giá AI | Tạo **khi bấm làm bài lần đầu** (`AssessmentService.generateRubric`, timeout 300 s) | **Có** |
| Kế hoạch học AI | Tạo khi bấm (`CompetencyService.learningPlan`, timeout 150 s) | **Có** |
| Che PII | Ở LLM Gateway (regex: email, SĐT, CCCD/CMND, link MXH, họ tên); highlights bỏ phần đầu CV | — |
| Kiểm tra file | Đuôi + magic bytes (PDF `%PDF-`, DOCX `PK`), ≤ 5 MB | — |
| Lỗi trong consumer | `requeue=False` → vào DLQ ngay, không thử lại | — |

Kết luận: phần chậm là **3 lời gọi Gemini đồng bộ**, không phải phần đọc CV. Giữ **RabbitMQ** (ADR-04); không chuyển Kafka.

## 1. Nguyên tắc chung

- Không thêm thư viện/dịch vụ mới khi nhóm chưa duyệt (AGENTS §4). Mục cần thứ mới được ghi ở §2.
- Migration chỉ **thêm** (cột/bảng mới), có `down`; không xoá dữ liệu người dùng; không `docker compose down -v`.
- ADR-05: AI chỉ ghi bảng/cột AI sở hữu (`cv_versions.parsed_data`, `cv_skills`, `ai_logs`). Dữ liệu Core sở hữu (rubric, kế hoạch học) do **Core** ghi khi nhận sự kiện kết quả.
- Message chỉ mang ID và kết quả cần thiết, **không** mang văn bản CV gốc.
- Mỗi task: code + test + cập nhật `PROJECT_MEMO.md`; chạy `npm run lint && npm test && npm run build` (core, frontend) và `pytest` (ai).

## 2. Quyết định cần nhóm chốt trước

| # | Câu hỏi | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| D1 | Dùng gói Gemini **trả phí** cho dữ liệu CV thật? | S3 | Có. Trước khi có, bật cờ chặn gửi nội dung CV (S3) |
| D2 | Thêm thư viện NER tiếng Việt (vd. `underthesea`) để che tên? | S2 | Chưa — làm regex + test trước, đo tỉ lệ sót rồi mới quyết |
| D3 | Thêm container **ClamAV** quét virus (~1 GB RAM)? | S5 | Tuỳ máy chạy demo; nếu không, chỉ làm các kiểm tra không cần dịch vụ mới |
| D4 | Thời hạn giữ CV đã xoá / CV của đơn đã đóng (vd. 90 ngày)? | S6 | 90 ngày, ghi vào BUSINESS_RULES |
| D5 | Sinh viên có được xem "ai đã mở CV của tôi"? | S6 | Có (minh bạch, đúng tinh thần Luật 91/2025) |
| D6 | AI được **đọc** `users.full_name` để che tên khi xử lý nền? | S1 | Có, chỉ đọc (không đưa tên vào message) |

## 3. Thứ tự thực hiện

```
Giai đoạn A – nền tảng          P6 đo thời gian  →  S2 che PII chặt hơn  →  S1 bản văn bản đã che
Giai đoạn B – chạy nền          P2 tách hàng đợi + P4 thử lại có độ trễ  →  P1 highlights chạy nền  →  P3 bộ câu & kế hoạch học dạng việc nền
Giai đoạn C – tối ưu thêm       P5 bỏ qua file trùng
Giai đoạn D – vận hành an toàn  S3 Gemini trả phí (+ cờ chặn)  ·  S4 mã hoá & mật khẩu  ·  S5 kiểm tra file  ·  S6 thời hạn lưu + nhật ký truy cập
```

Lý do: đo trước để có số so sánh (P6); bản văn bản đã che (S1) phải có trước khi đưa Gemini vào chạy nền (P1, P3); hạ tầng hàng đợi (P2, P4) dùng chung cho P1 và P3. Giai đoạn D độc lập, làm song song được.

Ước lượng (1 người, đã gồm test): A ≈ 2,5 ngày · B ≈ 5 ngày · C ≈ 0,5 ngày · D ≈ 3 ngày → **≈ 11 ngày công**. [Ước đoán]

---

## 4. Chi tiết từng task

### P6 – Đo thời gian từng bước (làm đầu tiên) · 0,5 ngày
- **Thay đổi:** AI ghi `ai_logs` cho cả `CV_HIGHLIGHTS`, `ASSESSMENT_BANK`, `LEARNING_PLAN`, `ASSISTANT_CHAT` (loại, model, `latency_ms`, SUCCESS/FAILED, mã lỗi 429/503). Event `cv.uploaded` thêm `enqueuedAt` để tính thời gian nằm trong hàng đợi.
- **Đầu ra:** truy vấn mẫu (p50/p95 theo loại, 7 ngày) ghi trong file này hoặc TESTING_AND_QUALITY.
- **Xong khi:** có số liệu nền trước khi làm P1–P5.

### S2 – Che PII chặt hơn · 1 ngày
- **Thêm vào `app/core/pii.py`:** địa chỉ (dòng có "Địa chỉ", số nhà + đường/phường/quận/TP), ngày sinh (cạnh "Ngày sinh"/"DOB"/"Năm sinh"), tên người trong dòng có nhãn ("Người hướng dẫn:", "Reference:", "Liên hệ:"), họ tên viết không dấu và đảo thứ tự, link cá nhân (github.com/<user>, trang portfolio riêng).
- **Bỏ hẳn** mục "Người tham chiếu / References" khi gửi AI.
- **Test:** 8–10 CV tiếng Việt **tự soạn** (không dùng CV thật) trong `tests/fixtures/`, kiểm từng loại PII bị che; test hồi quy không che nhầm kỹ năng/công ty.
- **Rủi ro:** che nhầm (vd. tên công ty trùng tên người) → giữ danh sách loại trừ là từ điển kỹ năng/công ty.

### S1 – Bản văn bản đã che dành riêng cho AI · 1 ngày (phụ thuộc S2, D6)
- **Thay đổi:** consumer `cv.uploaded`, sau khi parse, lưu `parsed_data.masked` = các mục CV (trừ phần đầu, trừ References) đã qua `mask_pii` với họ tên chủ CV. Không cần migration (cột AI sở hữu).
- Mọi lời gọi LLM có nội dung CV (highlights, ngữ cảnh trợ lý, bộ câu nếu có) **chỉ đọc `masked`**; Gateway vẫn che lần 2.
- Ngữ cảnh trợ lý (`assistant/domain/student-context.ts`) chuyển sang dùng bản đã che.
- **Test:** provider giả ghi lại prompt → assert không có email/SĐT/tên/địa chỉ của CV mẫu.
- **Xong khi:** không còn đường nào gửi văn bản CV chưa che ra ngoài.

### P2 – Tách hàng đợi theo loại việc · 0,5 ngày
- `ai.cv-parse` (việc nhanh, prefetch 4) và `ai.llm` (việc gọi Gemini, prefetch 1–2) + semaphore trong Gateway giới hạn số lời gọi Gemini song song (cấu hình `LLM_MAX_CONCURRENCY`, mặc định 2).
- **Xong khi:** Gemini quá tải không làm chậm việc đọc CV khác.

### P4 – Thử lại có độ trễ trước khi vào DLQ · 1 ngày
- Mỗi hàng đợi có thêm `<queue>.retry.30s`, `.retry.2m`, `.retry.10m` (TTL + dead-letter quay lại hàng chính); header `x-retry-count`.
- Lỗi **tạm thời** (503, 429, timeout, mất kết nối DB/S3) → thử lại 3 lần; lỗi **vĩnh viễn** (`CvParseError`, dữ liệu sai) → DLQ ngay. Hết lượt → DLQ + log.
- Core `messaging.service.subscribe` áp dụng cùng quy tắc cho consumer phía Core.
- **Test:** handler giả ném lỗi 503 hai lần rồi thành công → xử lý đúng 1 lần; lỗi vĩnh viễn → DLQ ngay.

### P1 – Tóm tắt CV (highlights) chạy nền · 1,5 ngày (phụ thuộc S1, P2, P4)
- **Luồng mới:** AI parse xong → tự phát `cv.enrich.requested {cvVersionId}` → consumer `ai.llm` tạo highlights từ `masked`, lưu `parsed_data.highlights` + `highlightsStatus` (PENDING/READY/FAILED) → phát `cv.enriched`.
- `POST /internal/ai/cv-versions/:id/highlights` thành **chỉ đọc**: trả kết quả có sẵn, hoặc `status: PENDING` kèm bản rule-based ngay lập tức; không còn gọi Gemini trong request.
- Core `GET /students/me/cv-highlights` trả thêm `status`; timeout giảm từ 120 s xuống ~5 s.
- FE: hiện bản rule-based ngay + dòng "AI đang sắp xếp lại CV…", tự làm mới mỗi 5 s (dừng khi READY/FAILED hoặc sau 3 phút).
- CV cũ chưa có highlights: lần đọc đầu phát `cv.enrich.requested` (không chờ).
- **Xong khi:** mở trang Hồ sơ < 1 s sau khi CV được đọc; highlights tự hiện không cần tải lại.

### P3 – Bộ câu đánh giá & kế hoạch học thành việc nền · 2 ngày (phụ thuộc P2, P4)
- **Migration 0015** `ai_jobs` (Core sở hữu): `id, type (ASSESSMENT_BANK | LEARNING_PLAN), ref_key, status (PENDING/RUNNING/DONE/FAILED), error, created_at, updated_at`, unique `(type, ref_key)` khi đang chạy để không tạo trùng.
- **Bộ câu:** `start()` khi kỹ năng chưa có rubric → tạo job + outbox `assessment.bank.requested {jobId, skillId, skillName}` → trả **202 `{status:'PREPARING', jobId}`**. AI soạn + lọc chéo → `assessment.bank.generated {jobId, skillId, questions}` → Core lưu rubric `AI_GENERATED` (logic hiện có trong `generateRubric`) → job DONE.
- **Kế hoạch học:** cùng mẫu với `learning.plan.requested` / `learning.plan.generated`.
- **Soạn sẵn:** khi Core nhận `cv.parsed`, tạo job bộ câu cho các kỹ năng trong CV chưa có rubric (bộ câu dùng chung → mỗi kỹ năng chỉ tốn 1 lần).
- API `GET /ai-jobs/:id` (chỉ chủ job hoặc job dùng chung); FE trang Đánh giá + panel Kế hoạch học hiện "Đang chuẩn bị…" và hỏi lại mỗi 5 s.
- **Test:** spec Core cho 202/PREPARING, nhận sự kiện kết quả, không tạo job trùng; pytest consumer AI.
- **Rủi ro:** thay đổi hợp đồng API `/assessments/start` → FE phải cập nhật cùng lúc.

### P5 – Bỏ qua file trùng · 0,5 ngày
- **Migration 0016** `cv_versions.file_sha256 CHAR(64)` + index; Core tính bằng `crypto` (có sẵn) khi upload.
- AI consumer: nếu **cùng sinh viên** đã có version PARSED cùng hash → sao chép `parsed_data` (gồm highlights) và `cv_skills`, bỏ qua parse + Gemini. Không dùng chéo giữa các sinh viên.
- Lợi ích chủ yếu là bỏ lời gọi Gemini; ưu tiên thấp.

### S3 – Gemini trả phí + cờ chặn · 0,5 ngày code (phụ thuộc D1)
- Cờ `LLM_ALLOW_CV_CONTENT` (mặc định `false` trong `.env.example`): khi `false`, highlights chỉ dùng bản rule-based và trợ lý không nhận nội dung CV.
- README ghi rõ: chỉ bật với khoá thuộc dự án Google Cloud có thanh toán. Kiểm tra lại điều khoản Gemini API hiện hành trước khi bật.

### S4 – Mã hoá khi lưu & thông tin đăng nhập · 1 ngày
- MinIO: bật mã hoá phía server (dev: `MINIO_KMS_SECRET_KEY`; khi triển khai trên S3 thật: default encryption của bucket); `PutObject` gửi `ServerSideEncryption`.
- Bỏ giá trị mặc định `guest/guest`, `minio12345` trong `docker-compose.yml` → lấy từ `.env` (`RABBITMQ_USER/PASS`, `S3_*`), `.env.example` ghi rõ phải đổi.
- Ghi checklist TLS cho RabbitMQ/MySQL/MinIO khi triển khai (không áp cho dev local).
- **Lưu ý:** đổi mật khẩu RabbitMQ/MinIO trên máy đang chạy cần tạo lại container dịch vụ đó; **không** xoá volume.

### S5 – Kiểm tra file upload · 0,5 ngày (+1 ngày nếu D3 = có)
- Đã có: đuôi + magic bytes + ≤ 5 MB.
- Thêm: DOCX phải có `word/document.xml`, giới hạn tổng dung lượng giải nén (chống zip bomb, vd. 50 MB) và số entry; PDF bị mã hoá/hỏng → FAILED với thông báo rõ; giới hạn số trang khi parse.
- Nếu D3 = có: container ClamAV, quét trước khi parse; nhiễm → FAILED, xoá object, thông báo.

### S6 – Thời hạn lưu + nhật ký truy cập CV · 1 ngày (phụ thuộc D4, D5)
- **Migration 0017** `cv_access_logs (id, cv_version_id, actor_user_id, actor_role, purpose, created_at)`; ghi mỗi lần cấp link tải (`cvs.service` cho sinh viên, `applications.service` cho HR).
- Sinh viên xem danh sách "Nhà tuyển dụng đã xem CV" ở trang CV (nếu D5 = có).
- Job định kỳ (`@nestjs/schedule` đã có): CV đã xoá mềm quá N ngày và **không còn đơn đang xử lý** → xoá object S3 + xoá văn bản đã parse (giữ metadata cho lịch sử đơn). Ghi quy tắc vào BUSINESS_RULES.

## 5. Kiểm thử chung & đầu ra

- Mỗi giai đoạn kết thúc bằng: lint/test/build (core, frontend), pytest (ai), CI migration up/down/up.
- Thử luồng thật sau giai đoạn B: tải CV → hồ sơ hiện ngay bản rule-based → highlights AI tự hiện; bấm đánh giá kỹ năng mới → "Đang chuẩn bị" → vào bài khi xong; tắt mạng Gemini giả lập 503 → thử lại rồi thành công.
- So sánh số liệu P6 trước/sau (p95 thời gian người dùng chờ ở trang Hồ sơ, trang Đánh giá).

## 6. Phân công 5 người (theo vai trò trong PHAN_CONG.md)

Giữ đúng vùng sở hữu hiện có: BE-1 = CV/hồ sơ/lộ trình (Core), BE-2 = database + migration + hạ tầng, BE-3 = AI Service, FE-1 = component chung + màn ứng viên (CV, hồ sơ), FE-2 = màn nâng cao (đánh giá, lộ trình, admin). Migration do **BE-2 gộp** (0015–0017) theo thiết kế BE-1 gửi.

| Người | Task chính | Phần việc cụ thể | Ước lượng |
|---|---|---|---|
| **BE-3** (AI) | S2, S1, P1 (AI), P6 (AI), S3 (cờ) | Che PII chặt hơn + bộ CV mẫu test; lưu `parsed_data.masked`; consumer `cv.enrich.requested` tạo highlights nền + `highlightsStatus`; endpoint highlights chỉ đọc; consumer `assessment.bank.requested` / `learning.plan.requested` phát kết quả; ghi `ai_logs` cho mọi lời gọi Gemini; cờ `LLM_ALLOW_CV_CONTENT`; S5 phần AI (PDF hỏng/mã hoá, giới hạn số trang) | ~4 ngày |
| **BE-2** (DB + hạ tầng) | P2, P4, S4, migration, P6 (Core) | Tách hàng đợi `ai.cv-parse` / `ai.llm` + giới hạn song song; hàng đợi thử lại 30 s / 2 m / 10 m cho AI (`consumers/runner.py`) và Core (`messaging.service`); migration 0015 `ai_jobs`, 0016 `file_sha256`, 0017 `cv_access_logs`; mã hoá MinIO + bỏ mật khẩu mặc định trong compose; API admin thống kê `ai_logs` (p50/p95 theo loại) | ~3,5 ngày |
| **BE-1** (Core CV/hồ sơ/lộ trình) | P3 (Core), P5, S6, S5 (Core), P1 (Core) | `ai_jobs` service + `GET /ai-jobs/:id`; `/assessments/start` trả 202 PREPARING; nhận `assessment.bank.generated` → lưu rubric; kế hoạch học cùng mẫu; soạn sẵn bộ câu khi `cv.parsed`; tính SHA-256 khi upload; ghi `cv_access_logs` khi cấp link tải; job định kỳ xoá CV hết hạn; kiểm tra DOCX (`word/document.xml`, giới hạn giải nén); `GET /students/me/cv-highlights` trả `status`, timeout 5 s | ~4 ngày |
| **FE-1** (ứng viên: CV, hồ sơ) | P1 (FE), S6 (FE), S5 (FE) | Trang Hồ sơ: hiện bản rule-based ngay + "AI đang sắp xếp lại CV…", tự làm mới 5 s; trang CV: danh sách "Nhà tuyển dụng đã xem CV" (nếu D5 = có); thông báo lỗi upload mới (file hỏng, quá lớn khi giải nén) | ~2 ngày |
| **FE-2** (đánh giá, lộ trình, admin) | P3 (FE), P6 (FE) | Trang Đánh giá: trạng thái "Đang chuẩn bị bộ câu…" + hỏi lại job; panel Kế hoạch học cùng mẫu; trang Admin "Hiệu năng AI" (bảng p50/p95, tỉ lệ lỗi 429/503 theo loại) | ~2 ngày |

### Lịch 2 tuần

| Thời điểm | Việc | Ai |
|---|---|---|
| Ngày 1 (cả nhóm, ~2 giờ) | Chốt D1–D6; chốt **hợp đồng** event + API (tên routing key, payload, `GET /ai-jobs/:id`, `status` của highlights) ghi vào `FEATURE_MAP.md` | Trưởng nhóm + 5 người |
| Ngày 1–3 | **Giai đoạn A** + hạ tầng: S2, S1, log P6 (BE-3) · P2, P4, migration 0015–0017 (BE-2) · P5, S5 Core (BE-1) · FE dựng sẵn trạng thái chờ bằng dữ liệu giả theo hợp đồng | Song song |
| Ngày 4–8 | **Giai đoạn B**: P1 (BE-3 → BE-1 → FE-1), P3 (BE-3 + BE-1 → FE-2) · song song **D**: S4 (BE-2), S6 (BE-1 + FE-1), S3 (BE-3) | Song song |
| Ngày 9 | Ghép nối + thử luồng thật (§5): tải CV, xem hồ sơ, làm bài kỹ năng mới, giả lập Gemini 503 | Cả nhóm |
| Ngày 10 | Sửa lỗi, so số liệu P6 trước/sau, cập nhật PROJECT_MEMO, mở PR | Cả nhóm |

### Điểm phối hợp (dễ kẹt nhất)

- **BE-3 ↔ BE-1:** payload `assessment.bank.generated` / `learning.plan.generated` phải khớp dạng `GeneratedQuestion` / `LearningPlanContent` hiện có — chốt ngày 1.
- **BE-2 → mọi người:** P2/P4 đổi tên hàng đợi; merge sớm (ngày 3) để BE-3/BE-1 dựng consumer trên đó.
- **BE-1 → FE-2:** `/assessments/start` đổi hợp đồng (202) → merge BE và FE **cùng một PR** hoặc FE xử lý được cả 2 dạng trong lúc chuyển.
- Review chéo: BE-3 ↔ BE-1, BE-2 ↔ BE-3 (hàng đợi), FE-1 ↔ FE-2.

## 7. Kết quả thực hiện (2026-11-20)

**Quyết định mặc định đã dùng.** Nhóm chưa trả lời §2, nên áp dụng các mặc định sau; đổi được bằng biến môi trường:

| # | Mặc định | Ghi chú |
|---|---|---|
| D1 | `LLM_ALLOW_CV_CONTENT=true` | Giữ hành vi cũ. Đặt `false` nếu chưa dùng gói Gemini trả phí. |
| D2 | Không thêm thư viện NER | Che PII bằng regex có mở rộng, kèm test. |
| D3 | Không thêm ClamAV | Chỉ kiểm tra cấu trúc DOCX/PDF. |
| D4 | `CV_RETENTION_DAYS=90` | |
| D5 | Có | Trang CV có khối "Nhà tuyển dụng đã xem CV". |
| D6 | Có | AI chỉ đọc `users.full_name` để che tên. |

**Khác kế hoạch:**
- Một migration `0015-cv-pipeline-hardening` thay cho 0015–0017. Không cần cột `file_sha256`, vì `cv_versions.checksum` (SHA-256) đã có sẵn.
- Không có API `GET /ai-jobs/:id`. FE gọi lại chính API (`POST /students/me/assessments`, `GET …/plan`) mỗi 5 s; lỗi trong 2 phút gần nhất trả `503` kèm lý do.
- Giữ tên hàng đợi cũ `ai.cv-uploaded`, vì đổi tên sẽ để lại hàng đợi mồ côi vẫn nhận tin. Thêm `ai.cv-enrich`, `ai.assessment-bank`, `ai.learning-plan`, `ai.cv-purged` (kênh LLM có prefetch riêng `LLM_BACKGROUND_CONCURRENCY`), `core.assessment-bank-generated`, `core.learning-plan-generated`, `core.ai-job-failed`, `core.cv-parsed-prewarm`.
- Không đặt semaphore trong Gateway: trợ lý chat (tương tác) không phải xếp hàng sau việc nền.
- Mã hoá MinIO bật thủ công (README "Mã hoá file CV"), vì truyền khoá rỗng trong compose có thể làm MinIO không khởi động [Ước đoán].
- RabbitMQ: tài khoản lấy từ `.env` (`RABBITMQ_USER/PASS`), mặc định vẫn `guest`.
- Soạn sẵn bộ câu: tối đa `ASSESSMENT_PREWARM_LIMIT=3` kỹ năng mỗi CV mới, để tiết kiệm hạn mức Gemini.

**Kiểm tra đã chạy ở môi trường tạm (không có npm/Docker):**
- pytest: 80 pass; 2 lỗi có sẵn từ trước do thiếu `rapidfuzz`/`fastapi`.
- Spec Core: 65/65 ở các module đã sửa; toàn bộ 146 pass, 21 lỗi có sẵn ở auth/filter do runner.
- tsc stub: Core không lỗi mới; FE chỉ 2 lỗi do stub React Query thiếu `dataUpdateCount`.

**Phải chạy thật:**
- `npm run lint && npm test && npm run build` (core, frontend) và CI migration up/down/up (6 lần revert).
- Thử luồng: tải CV → trang Hồ sơ hiện ngay, bản AI tự cập nhật → làm bài kỹ năng mới (thấy "Đang chuẩn bị") → mở kế hoạch học → HR mở CV → sinh viên thấy trong "Nhà tuyển dụng đã xem CV".
