# 05 — AI, CV Pipeline & OKF Audit (Phase 5)

## 1. CV pipeline (AS-IS) — `diagrams/02_AS-IS_cv-upload-sequence.mmd`

| Bước | Input → Output | Service / file | Lưu ở | Bảo vệ / lỗi |
|---|---|---|---|---|
| Upload | file multipart → 202 `{versionId}` | Core `cvs.controller.ts`, `cvs.service.ts:170-214` | MinIO (khoá ngẫu nhiên) + `cv_versions` UPLOADED + `outbox_events` | consent bắt buộc (428); ≤ 10 MB; kiểm **nội dung** file (`cv-file-policy.ts`); DB lỗi → xoá file bù |
| Phát sự kiện | outbox → `cv.uploaded` | `messaging.service.ts` relay 2 s | RabbitMQ | retry có trễ, `.dlq` |
| Nhận sự kiện | → PARSING | AI `consumers/handlers.py` | `cv_versions.parse_status` | bỏ qua file trùng đã đọc cùng PARSER_VERSION (idempotent một phần) |
| Tách chữ | PDF chữ (pdfplumber theo toạ độ, tách cột), DOCX, ảnh / PDF scan → Tesseract vie+eng (≤ 3 trang, 200 dpi, 60 s) | `cv_parser.py`, `ocr.py` | — | CV không đọc được → FAILED + thông báo cho sinh viên |
| Chia mục, kỹ năng | sections, kỹ năng từ điển (bỏ câu phủ định), kinh nghiệm theo tháng | `cv_parser.py` PARSER_VERSION 4, `skill_normalizer.py` | `parsed_data`, `cv_skills` | — |
| Che PII | bỏ mục header/personal/references; regex email, SĐT, CCCD, nhãn cá nhân; tên chủ CV | `core/pii.py` | `parsed_data.masked` | — |
| Làm giàu bằng LLM (tóm tắt) | masked text → highlights | AI + Gemini | `parsed_data.highlights*` | Chỉ khi `LLM_ALLOW_CV_CONTENT=true` (mặc định `false`) **và** Ollama che tên/địa chỉ chạy được; Ollama lỗi → **không gửi** (`PiiMaskingUnavailable`) |
| Matching | masked text + kỹ năng + level → OKF | `services/matching.py`, `okf/engine.py` | `match_results`, Redis | OKF không dùng LLM |
| Thông báo | `cv.parsed` → Core | Core consumer | `student_profiles` đồng bộ, `notifications` | — |

**Phân biệt 4 mức thành công** (theo nhật ký 30 ngày tới 2026-12-06, `ai_activity_logs`):
Upload — TC-CV-CONCURRENT-001: 16/16 nhận (2 kịch bản); Parsing — `CV_PARSE` 125 thành công / 0 lỗi;
Enrichment — `CV_HIGHLIGHTS` 45 thành công / 3 lỗi, **lượt cuối 2026-11-28**, sau đó tắt theo cấu hình → trạng thái
`SKIPPED` là hành vi đúng thiết kế, không phải lỗi; Matching — `MATCH` 20 580 thành công / 118 lỗi (0,6 %).

**Các lỗi cũ** (kiểm lại trên bản hiện tại):

| Lỗi cũ | Hiện trạng | Bằng chứng |
|---|---|---|
| `highlights=SKIPPED` | Còn, **do cấu hình** `LLM_ALLOW_CV_CONTENT=false` (bảo vệ dữ liệu); giao diện dùng bản RULES | `config.py:30`; nhãn "Không gửi AI (theo cấu hình)" ở `/admin/ai-ops` |
| `LLM_NOT_VERIFIED`, `SKIPPED_EMPTY_CONTENT` | NOT VERIFIED trên bản hiện tại (không tái hiện được bằng dữ liệu demo hôm nay) | — |
| PARSED nhưng enrichment chưa xong | Có thể, theo thiết kế: PARSED không chờ LLM | `handlers.py` |
| CV treo UPLOADED/PARSING | Admin thấy danh sách "kẹt > 15 phút" và có nút đọc lại | `admin-ai-ops.service.ts` `STUCK_AFTER_MINUTES` |
| Timeout khi upload nhiều CV | Không tái hiện với 8 CV đồng thời (upload ≤ 929 ms, xử lý ≤ 14,1 s) | TC-CV-CONCURRENT-001 |

Tình huống chưa kiểm (NOT VERIFIED): CV scan nhiều cột (đã biết đọc sai thứ tự), CV chứa prompt injection (OKF không
dùng LLM nên không ảnh hưởng điểm; trợ lý AI chưa thử), PII bị bỏ sót (chưa có bộ đo recall che PII), worker chết giữa
chừng, vượt số lần retry.

## 2. Mô hình và dịch vụ AI (từ `backend/ai/app/config.py`, nhật ký)

| Mục | Giá trị | Ghi chú |
|---|---|---|
| LLM provider | Gemini API (`LLM_PROVIDER`, khoá trong `.env`, không in) | — |
| Model mặc định | `gemini-3.5-flash-lite` | log thực tế: `gemini-3.5-flash-lite|…`, có lượt `gemini-3.6-flash` |
| Fallback | `gemini-3.5-flash-lite, gemini-3.6-flash, gemini-2.5-flash` khi 429/503 (404 của model phụ bị bỏ qua) | `llm_gateway.py:55-70` |
| Timeout LLM | 45 s / lượt | `llm_gateway.py:62` |
| Structured output | JSON schema gửi kèm; Gemini từ chối schema → thử lại không schema rồi `fit_to_schema` | `llm_gateway.py:79-90, 229` |
| Concurrency LLM nền | 2 | `LLM_BACKGROUND_CONCURRENCY` |
| PII lớp 2 | Ollama `qwen2.5:1.5b`, timeout 60 s, concurrency 1, fail-closed | `pii.py` |
| OCR | Tesseract `vie+eng`, ≤ 3 trang, 200 dpi | `ocr.py`, `config.py:50-54` |
| Prompt version | ghi trong log dạng `model|tên@n` (vd. `cv-highlights@2`, `learning-plan@2`, `assessment-bank@1`) | `ai_activity_logs.provider_model` |
| Chi phí | Cột `cost_usd` có trong log; NOT VERIFIED tổng chi phí | — |
| Hallucination | Câu hỏi đánh giá do AI tạo phải được Admin duyệt; ngân hàng chưa duyệt tính thấp hơn | `/admin/assessment-banks` |

## 3. OKF okf-2.1.0

Nguồn: `backend/ai/okf/engine.py` (`VERSION = "okf-2.1.0"`), tài liệu `docs/evaluation/SCORING_METHODOLOGY.md`, test
`tests/test_okf_v2.py`, `test_okf_relevance.py` (50 test OKF pass). Nhật ký xác nhận đang chạy: 221 lượt MATCH với
`okf-2.1.0` sau deploy (2026-12-06).

- **Tiêu chí và trọng số gốc** (`CRITERIA_WEIGHTS`): kỹ năng 0,40 · kinh nghiệm 0,25 · học vấn 0,15 · chứng chỉ 0,10 ·
  lĩnh vực 0,10 · đánh giá 0 (chỉ xác minh level trong tiêu chí kỹ năng). Tiêu chí tin không yêu cầu → `NOT_APPLICABLE`,
  trọng số chia lại.
- **Kỹ năng**: REQUIRED 1,0 / PREFERRED 0,4; có mặt trong CV chứng minh 50 % (`PRESENCE_SHARE`), 50 % còn lại cần
  level; chỉ bài đánh giá xác minh level. Quan hệ: EXACT/ALIAS, IMPLIES, SIMILAR (chuyển đổi, có trọng số < 1),
  PREREQUISITE.
- **Khoảng điểm**: mỗi tiêu chí có [low, high]; `score = low + 0,5 × (high − low)` (`UNVERIFIED_PRIOR`);
  `evidence_coverage` = phần trọng số có bằng chứng đánh giá được.
- **Eligibility** tách khỏi điểm: thiếu yêu cầu bắt buộc → `REQUIREMENTS_NOT_MET` / `INSUFFICIENT_DATA`, không trừ điểm.
- **Kinh nghiệm liên quan** (2.1): DIRECT / PARTIAL / UNKNOWN / UNRELATED theo ngưỡng heuristic `RELEVANCE_RULES`.

### Ví dụ truy vết (SYNTHETIC TEST DATA — mở rộng từ `test_relevant_experience_is_separate_from_total`)

Tin "Kế toán thuế" (ngành Kế toán - Tài chính), cần 24 tháng; kỹ năng: Kế toán thuế (REQUIRED, chuyên ngành), Excel
(PREFERRED). CV: kỹ năng Kế toán thuế, Excel (chỉ có mặt, chưa đánh giá); kinh nghiệm "Kế toán thuế công ty A" 12 tháng,
"Nhân viên bán hàng" 24 tháng. Không yêu cầu bằng cấp / chứng chỉ.

| Tiêu chí | Trọng số sau chia lại | low | high | provisional | đóng góp |
|---|---|---|---|---|---|
| Kỹ năng | 0,40/0,75 = 0,5333 | 0,5 | 1,0 | 0,75 | 0,4000 |
| Kinh nghiệm | 0,25/0,75 = 0,3333 | 0,5 (12/24 tháng trực tiếp) | 1,0 (12 + 24 tháng "chưa đủ mô tả") | 0,75 | 0,2500 |
| Lĩnh vực | 0,10/0,75 = 0,1333 | 0,3333 | 0,3333 | 0,3333 | 0,0444 |
| Học vấn, chứng chỉ | N/A | — | — | — | — |

Kết quả chạy thật hàm `okf.engine.match` (2026-12-06): **score 0,6944 (hiển thị ~69 %), khoảng [0,4778; 0,9111],
coverage 0,4667, eligibility `VERIFICATION_REQUIRED`**. Kiểm tay: 0,4 + 0,25 + 0,0444 = 0,6944;
low = 0,5333×0,5 + 0,3333×0,5 + 0,1333×0,3333 = 0,4778. Mục "Nhân viên bán hàng" bị xếp UNKNOWN (mô tả < 4 từ phân
biệt) chứ không phải UNRELATED — hệ thống không đoán khi thiếu mô tả.

### Trả lời 10 câu hỏi

| # | Câu hỏi | Trả lời (theo code hiện tại) |
|---|---|---|
| 1 | Vì sao OKF thay vì LLM chấm? | Hàm thuần: lặp lại được, giải thích từng tiêu chí, test được, không gửi CV ra ngoài |
| 2 | Lặp lại nhất quán? | Có: không I/O, không ngẫu nhiên; cache theo khoá đầy đủ |
| 3 | Kỹ năng tương đương? | Qua quan hệ có trọng số trong ontology (Admin quản lý), không phải bằng nhau |
| 4 | Android = iOS? | Không: SIMILAR 0,4 → chỉ "liên quan một phần" (`test_android_is_not_ios`) |
| 5 | CV thiếu thông tin? | UNKNOWN, khoảng [0, 1], không phải 0 (`test_experience_states`) |
| 6 | JD thiếu tiêu chí? | Tiêu chí đó NOT_APPLICABLE, trọng số chia lại |
| 7 | Thiếu yêu cầu bắt buộc nhưng điểm cao? | Eligibility báo riêng; HR thấy nhãn; không bị "mua lại" bằng kỹ năng khác (`test_missing_required_skill_cannot_be_bought_back_with_extras`) |
| 8 | Người dùng hiểu điểm? | Giải thích theo tiêu chí, khoảng, độ phủ ở cả sinh viên và HR (cùng dữ liệu) |
| 9 | Đổi CV/JD có tính lại? | Có: khoá cache gồm CV version, content_hash, phiên bản OKF |
| 10 | Trường hợp biên? | Ngưỡng liên quan là heuristic chưa hiệu chỉnh; CV mô tả ngắn bị UNKNOWN nên khoảng điểm rộng |

## 4. Benchmark

| Bộ | Dữ liệu | Ground truth | Kết quả | Giới hạn |
|---|---|---|---|---|
| 300 tin × 12 persona | tổng hợp (`docs/demo-data`) | nhóm nghề persona nhắm tới, do tác giả đặt trước khi chạy | okf-1.1 → okf-2.x: P@5 0,967 → 0,983; NDCG@10 0,843 → 0,914; MRR 1,0 → 1,0. Chạy lại okf-2.1.0 ngày 2026-12-06: không đổi | Nhãn tự đặt, persona không có kinh nghiệm → không đo được phần 2.1 |
| 8 cặp mẫu | `okf/eval/sample` | **nhãn giả** để thử script | Spearman okf-2.x 0,920 **thấp hơn** okf-1.1 0,969; baseline 0,654 | Không có ý nghĩa thống kê |
| Nhãn độc lập (M11) | chưa có | — | — | Runbook sẵn sàng; người chấm là thành viên nhóm → phải ghi "nhóm tự chấm" |

Không được gọi các số trên là "độ chính xác". Benchmark **chưa chứng minh** chất lượng trong tuyển dụng thực tế.
