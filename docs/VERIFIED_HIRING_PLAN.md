# Kế hoạch "Verified Hiring": OKF thật + hồ sơ năng lực đã xác thực

> Trạng thái (2026-11-20): **trụ 1 (OKF thật) và trụ 2 (bộ đo) ĐÃ CÀI ĐẶT**, chờ chạy thật và chờ nhãn của giảng viên. Trụ 3–4 chưa làm.
> Q1 đã chốt: nhóm tự xây OKF. Q3: giảng viên chấm theo tài liệu "Hướng dẫn chấm bộ đánh giá OKF".
> Mục tiêu một câu: doanh nghiệp không phải đọc 500 CV. Họ thấy những ứng viên có kỹ năng **đã xác thực**,
> kèm điểm phù hợp do **OKF** tính và **giải thích được**.

## 0. Hiện trạng (đã đối chiếu code)

| Thành phần | Hiện nay | Vấn đề |
|---|---|---|
| OKF (bắt buộc của đề tài) | Chỉ có `adapters/okf/stub.py`: điểm = số kỹ năng trùng tên / số kỹ năng của job; gắn nhãn `STUB-NOT-OKF` | Chưa có OKF thật; điểm không có cơ sở |
| Đầu vào matching | Kỹ năng CV + `student_skills.proficiency` (tự khai) | **Bỏ qua level đã đánh giá** và `job_skills.min_proficiency` |
| Khớp kỹ năng | Trùng tên hoặc rapidfuzz ≥ 85 (chỉ để hiển thị) | Không hiểu quan hệ: "Next.js" → "React", "PostgreSQL" ≈ "MySQL" |
| Cache key | `model_version` lấy từ `adapter.version`, nhưng adapter không có thuộc tính này → luôn là `"unknown"` | Đổi phiên bản OKF vẫn có thể đọc kết quả cũ (ADR-06) |
| Phía HR | Danh sách ứng viên theo từng tin, sắp theo điểm | HR không chủ động tìm người được; không có so sánh, không có giải thích |
| Đánh giá chất lượng | Không có | Không chứng minh được điểm số đúng |

## 1. Quyết định đã chốt và cần chốt

- **Đã chốt (2026-11-20):** OKF là module bắt buộc, làm theo hướng "Verified Hiring".
- **Q1 – Ai cung cấp OKF?** Repo không có tài liệu hay mã của OKF bên ngoài. Kế hoạch giả định **nhóm tự xây OKF** đúng theo tên gọi "Ontology-based Knowledge Framework", thành một package riêng, chạy qua `OKF_MODE=python`, đúng hợp đồng `contract.py`. Nếu có bên cung cấp OKF thật, chỉ thay package; mọi phần khác giữ nguyên (adapter đã tách sẵn).
- **Q2 – Thang điểm:** chọn Lựa chọn A + C ở `OPEN_DECISIONS §1`: `score` 0–1, `scale_max = 1.0`, kèm `factors` chi tiết; hiển thị 0–100.
- **Q3 – Ai gán nhãn bộ đánh giá?** Đề xuất: 1 giảng viên + 1–2 HR quen biết chấm khoảng 60 cặp (CV, job). Cần nhóm xác nhận người.

## 2. Bốn trụ cột và thứ tự

| # | Trụ cột | Vì sao trước/sau |
|---|---|---|
| 1 | **OKF thật + điểm giải thích được** | Lõi đề tài; không có thì mọi thứ khác mất uy tín |
| 2 | **Đo chất lượng OKF** (bộ đánh giá + chỉ số) | Biến "AI cho điểm" thành "khớp với HR x%", là bằng chứng khi bảo vệ |
| 3 | **Phía doanh nghiệp:** tìm ứng viên ngược, phân tích JD, so sánh | Thứ doanh nghiệp lớn trả tiền |
| 4 | **Hồ sơ năng lực công khai** (Skill Passport) | Giá trị bên ngoài nền tảng; làm ở mức tối thiểu |

Thống kê kỹ năng cho nhà trường (`/skill-trends` với dữ liệu thật) để **sau** đồ án, trừ khi còn thời gian.

## 3. Thiết kế OKF (trụ 1)

### 3.1 Ontology kỹ năng (dữ liệu)
- Bảng mới (migration 0016, Core sở hữu, AI chỉ đọc):
  - `skill_relations(skill_id, related_skill_id, relation, weight)`, trong đó `relation` ∈ `IS_A` ("Next.js" IS_A "React framework"), `IMPLIES` (biết Next.js ⇒ biết React ở mức thấp hơn), `SIMILAR` (PostgreSQL ~ MySQL, weight 0.6), `PREREQUISITE` (JavaScript → React).
  - `skill_categories`: cây nhóm (Frontend → Web → IT).
- Seed: khoảng 300 quan hệ cho khoảng 115 kỹ năng hiện có (migration 0009); file seed để nhóm sửa bằng tay, có review.
- Admin sửa quan hệ qua một màn đơn giản (làm sau, nếu kịp).

### 3.2 Thuật toán (package `backend/ai/okf/`, thuần Python, không gọi LLM, có version)
Cho mỗi kỹ năng của job:
1. **Khớp qua ontology:** tìm bằng chứng tốt nhất trong CV, theo thứ tự trùng trực tiếp (1.0) > `IMPLIES`/`IS_A` (0.8) > `SIMILAR` (theo weight) > không có (0).
2. **Mức độ:** level ứng viên lấy theo thứ tự ưu tiên `ĐÃ ĐÁNH GIÁ` > `tự khai` > `có trong CV, chưa rõ level` (coi là 2, và giảm độ tin cậy). So với `min_proficiency` của job: đủ thì 1.0, thiếu thì giảm tuyến tính.
3. **Trọng số:** REQUIRED = 1.0, PREFERRED = 0.4. Thiếu kỹ năng REQUIRED thì cộng một mức phạt riêng (không để ứng viên "bù" bằng nhiều kỹ năng phụ).
4. **Thành phần khác:** kinh nghiệm (tháng) so với yêu cầu, ngành học so với lĩnh vực của job (qua cây category), mỗi thành phần trọng số nhỏ.
5. **Điểm tổng** = Σ trọng số × thành phần, chuẩn hoá về 0–1. `factors` liệt kê từng đóng góp kèm nhãn tiếng Việt, ví dụ: "React: đã xác thực level 3 ≥ yêu cầu 2 (+0.25)", "Docker: thiếu (REQUIRED, −0.15)", "Next.js ⇒ React (ontology)".
6. **Độ tin cậy** (`confidence` trong factors): cao khi phần lớn level đã được xác thực; thấp khi chủ yếu là "có trong CV".

Ràng buộc: chạy nhanh (< 50 ms/cặp, để tìm ứng viên ngược trên vài nghìn sinh viên), deterministic (cùng input thì cùng điểm), có `version` (`okf-1.1.0`). LLM **không** tham gia tính điểm; chỉ có thể dùng LLM để gợi ý quan hệ ontology mới cho người duyệt.

### 3.3 Nối vào nền tảng
- `OkfAdapter` có thuộc tính `version` thật (sửa lỗi cache key `"unknown"`).
- `MatchingService` gửi level đã đánh giá cùng nguồn của level (`assessed`/`declared`/`cv`), và `min_proficiency` của job.
- `match_results` lưu `factors`, `confidence`, `okf_version` (migration 0016).
- Khi sinh viên làm bài đánh giá và level thay đổi thì điểm cũ hết hiệu lực: thêm `levels_hash` vào cache key.
- Giao diện:
  - Thẻ việc làm và trang chi tiết job hiện điểm, "vì sao phù hợp" (3 lý do chính), "còn thiếu", và độ tin cậy.
  - Kỹ năng thiếu có nút "Học → Lộ trình" và "Đánh giá để tăng độ tin cậy".

## 4. Đo chất lượng OKF (trụ 2)
- `backend/ai/okf/eval/`: khoảng 60 cặp (CV đã che PII, job) do người chấm 1–5 hoặc "mời phỏng vấn / không".
- Script `python -m okf.eval` in ra: Spearman giữa điểm OKF và điểm người chấm; precision@5 khi xếp hạng ứng viên cho mỗi job; kết quả so với stub cũ.
- Chạy trong CI (job AI): điểm tụt dưới ngưỡng đã chốt thì CI báo đỏ, để không ai vô tình làm OKF tệ đi.
- Con số đưa vào slide bảo vệ, ví dụ "Spearman 0,7 so với 0,3 của bản đơn giản" (giá trị thật lấy sau khi đo).

## 5. Phía doanh nghiệp (trụ 3)
1. **Tìm ứng viên ngược:** HR chọn một tin (hoặc dán JD) → `GET /companies/me/jobs/:id/talent` → danh sách sinh viên **đã bật "cho phép nhà tuyển dụng tìm thấy"**, xếp theo OKF, mỗi người có 3 lý do và độ tin cậy. Chưa lộ tên hay liên hệ; HR bấm "Mời ứng tuyển" thì gửi thông báo, sinh viên đồng ý mới thấy hồ sơ đầy đủ.
   - Hiệu năng: lọc trước bằng ontology (ít nhất 1 kỹ năng REQUIRED khớp), rồi mới chạy OKF trên phần còn lại; tính nền khi tin được đăng (`job.published`) và lưu kết quả.
2. **Phân tích JD bằng AI:** HR dán mô tả → LLM gợi ý danh sách kỹ năng (chuẩn hoá về từ điển), REQUIRED/PREFERRED, level tối thiểu; cảnh báo "yêu cầu 3 năm kinh nghiệm cho vị trí thực tập". HR duyệt trước khi lưu.
3. **So sánh ứng viên:** chọn 2–5 người, xem bảng theo từng kỹ năng (level, đã xác thực hay chưa) và factors OKF.
4. Quy tắc giữ nguyên: AI chỉ gợi ý, không tự loại ai; mọi lần xem hồ sơ đều ghi `cv_access_logs`.

## 6. Hồ sơ năng lực công khai (trụ 4, tối thiểu)
- Sinh viên bật "Hồ sơ công khai" → link `/p/<mã ngẫu nhiên>`: kỹ năng đã xác thực (level, ngày), dự án từ CV (bản đã che), lộ trình đã hoàn thành. **Không** có email, SĐT, CV gốc. Tắt là link chết ngay.
- Kỹ năng chỉ hiện "đã xác thực" khi bộ câu là `CURATED` hoặc `AI_GENERATED` đã được duyệt (`reviewed_at`). Vì vậy cần **màn admin duyệt bộ câu** (đang nợ từ trước).

## 7. Phân công 5 người (theo vai trò PHAN_CONG.md)

| Vai trò | Việc | Ước lượng |
|---|---|---|
| **BE-3 (AI)** | Package OKF (khớp qua ontology, level, trọng số, factors, version); nối `OKF_MODE=python`; script đánh giá + CI; prompt phân tích JD | ~6 ngày |
| **BE-2 (DB + hạ tầng)** | Migration 0016 (`skill_relations`, `skill_categories`, cột `match_results`, cờ cho phép tìm thấy, `public_profiles`); seed ontology cùng BE-3; tính nền talent khi `job.published`; cache key `levels_hash` | ~4 ngày |
| **BE-1 (Core)** | API talent, mời ứng tuyển, so sánh, hồ sơ công khai; màn API duyệt bộ câu (`reviewed_at`); gửi level đã đánh giá sang matching | ~5 ngày |
| **FE-1 (ứng viên)** | Điểm + "vì sao phù hợp" + độ tin cậy trên thẻ việc và trang chi tiết; công tắc "cho phép tìm thấy"; trang hồ sơ công khai | ~4 ngày |
| **FE-2 (NTD + admin)** | Trang "Tìm ứng viên", so sánh, phân tích JD trong form đăng tin; màn admin duyệt bộ câu và quan hệ ontology | ~5 ngày |
| **Cả nhóm** | Gán nhãn khoảng 60 cặp cho bộ đánh giá (mỗi người khoảng 12 cặp, cùng thang điểm) | ~0,5 ngày/người |

Tổng khoảng 24 ngày công, tức khoảng 1 tuần rưỡi khi 5 người làm song song. [Ước đoán]

## 8. Lịch

| Tuần | Việc |
|---|---|
| 1 (đầu tuần) | Chốt Q1–Q3; chốt hợp đồng OKF (`factors`, `confidence`) và API talent; BE-2 seed ontology; cả nhóm gán nhãn bộ đánh giá |
| 1 | BE-3 viết OKF + chạy đánh giá lần đầu; BE-1/BE-2 migration 0016 + nối matching; FE dựng giao diện bằng dữ liệu giả theo hợp đồng |
| 2 | Talent search, so sánh, phân tích JD, hồ sơ công khai, duyệt bộ câu; chỉnh trọng số OKF theo kết quả đánh giá |
| 2 (cuối) | Ghép nối, chạy luồng demo, chụp số liệu đánh giá cho slide, PR + CI |

## 9. Kịch bản demo (thước đo "xong")
1. HR đăng tin "Thực tập React" → AI gợi ý kỹ năng từ JD → HR duyệt.
2. Bấm "Tìm ứng viên" → 10 sinh viên, mỗi người có điểm OKF, 3 lý do, độ tin cậy.
3. So sánh 3 người → mời 1 người.
4. Sinh viên thấy lời mời, thấy mình thiếu Docker → học theo lộ trình → làm bài đánh giá → điểm OKF và độ tin cậy tăng.
5. Slide: "OKF khớp với đánh giá của HR ở mức x" (số đo thật).

## 10. Rủi ro
- **Ontology seed sai** thì điểm sai một cách hệ thống. Cách giảm: file seed có review chéo, bộ đánh giá bắt lỗi.
- **Bộ đánh giá quá nhỏ** (60 cặp) nên chỉ số dao động. Ghi rõ khoảng tin cậy; không tuyên bố quá mức.
- **Tìm ứng viên ngược và dữ liệu cá nhân:** chỉ sinh viên đã đồng ý; ẩn danh tới khi sinh viên chấp nhận lời mời (Luật 91/2025).
- **Phạm vi:** nếu thiếu thời gian, cắt theo thứ tự trụ 4 → phân tích JD → so sánh. Không cắt trụ 1–2.

## 11. Đã cài đặt (2026-11-20)
- Migration `0016-skill-ontology`: bảng `skill_relations` + 136 quan hệ seed (IMPLIES / SIMILAR / PREREQUISITE). Bảng `skill_categories` để sau.
- `backend/ai/okf/engine.py` (`okf-1.1.0`): khớp qua ontology (cả 2 bước IMPLIES), level đã xác thực / tự khai / chỉ có trong CV, mức phạt khi thiếu kỹ năng bắt buộc, kinh nghiệm, lĩnh vực; trả `factors` tiếng Việt + `confidence`. Thuần Python, cho kết quả xác định.
- Adapter: `OKF_MODE=python` mặc định (`okf.engine:match`); `version` thật. Khoá cache gồm version + hash ontology + hash level (làm bài đánh giá xong thì điểm tự cập nhật).
- Matching gửi level đã đánh giá (bài làm từ khi tạo CV hiện tại), `min_proficiency` của job, bản CV đã che.
- Bộ đo: `python -m okf.eval`; xuất cặp thật bằng `app.tools.export_okf_pairs`; CI chặn khi Spearman < 0,5 (dùng dữ liệu mẫu tự tạo cho tới khi có nhãn thật).
- Trang chi tiết việc: "Vì sao phù hợp", "Còn thiếu", độ tin cậy.
- Kiểm tra: pytest 99 qua (2 lỗi có sẵn do thiếu thư viện), tsc stub không lỗi mới. Số đo trên 8 cặp mẫu **tự tạo** (Spearman OKF 0,97, baseline 0,65) **không** phải bằng chứng chất lượng; chỉ dùng số đo trên nhãn của giảng viên.

### 11.1 Trụ 3 (2026-11-20)
- **Đồng ý được tìm thấy:** `PUT /students/me/discoverable` (mặc định tắt). Pool = SV đã bật + có CV đã phân tích (tối đa 300).
- **Tìm ứng viên:** `GET /companies/me/jobs/:id/talent` → AI `/internal/ai/talent` (OKF cho từng CV, chỉ trả kết quả thành công). Ref ẩn danh = sha256(studentId:jobId) 12 ký tự, khác nhau giữa các tin nên không ghép được danh sách. Tên/email chỉ hiện khi SV nhận lời mời hoặc tự ứng tuyển; không bao giờ trả file CV.
- **Mời:** `POST /companies/me/jobs/:id/talent/:ref/invite` (tin phải PUBLISHED, 1 lời mời / tin / SV). SV: `GET /students/me/invitations`, `POST /students/me/invitations/:id/respond`.
- **So sánh:** tối đa 4 ứng viên, bảng theo từng kỹ năng của tin (lấy từ factors OKF).
- **Phân tích JD:** `POST /companies/me/jobs/analyze` → AI `/internal/ai/jd-analysis` (chỉ đọc nội dung tin, không có dữ liệu ứng viên); gợi ý kỹ năng + level tối thiểu, HR xem lại trước khi lưu.
- **Duyệt bộ câu AI:** `/admin/assessment-banks` (xem câu + đáp án, duyệt → `reviewed_at`, ngừng dùng → RETIRED). OKF okf-1.1.0: level từ bộ câu chưa duyệt = `ASSESSED_UNREVIEWED` (tin cậy 0.8).

### 11.2 Trụ 4 (2026-11-24)
- Hồ sơ năng lực công khai: migration 0020 (`student_profiles.public_slug`, `public_since`). Bật → link `/p/<mã ngẫu nhiên 16 ký tự>`; tắt → xoá mã, link cũ 404 ngay.
- Nội dung: tên, headline/ngành/nơi ở/giới thiệu do sinh viên tự viết, kỹ năng đã xác thực (lần làm bài gần nhất, Level ≥ 1, bộ câu `CURATED` hoặc đã duyệt), kỹ năng có trong CV (ghi "chưa kiểm tra"). Không có email, SĐT, file CV, nội dung CV.
- Ghi chú phạm vi: User Story v1.0 xếp "Competency Profile" (FR-STU-11) vào nhóm hoãn; tính năng này là phần mở rộng của kế hoạch Verified Hiring.
