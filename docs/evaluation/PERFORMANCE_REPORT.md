# Performance report — M10

> Các số dưới đây đo ngày 28/11–08/12/2026, khi bảng việc làm còn tin mẫu; từ 26/12/2026 hệ thống chỉ còn 5.000 tin thật (migration 0045) và chưa đo lại tải trên bộ mới.

Một máy dev (Windows, Docker Desktop). Số đo trên máy này, **không phải cam kết hiệu năng
production**. Lượt đo mới nhất: 2026-12-06 08:49 (sau s29: okf-2.1.0, PARSER_VERSION 4), ngay sau deploy. Lượt 2026-11-28 giữ ở §2b để so sánh. Cách đo lại ở §5.

## 1. Tối ưu đã làm (đo trước / sau trên cùng máy)

| Vấn đề | Nguyên nhân | Sửa | Trước → sau |
|---|---|---|---|
| `GET /match/recommended` lần đầu vượt timeout 30 s của Core | `match_features.alias_used` quét cả từ điển cho mỗi kỹ năng × mỗi tin | chỉ mục ngược `SkillDictionary.keys_of` | `prepare()` 30 tin: 8.68 s → 0.18 s |
| `GET /match/recommended` chậm cả khi đã có cache | AI đọc phần CV cho từng tin; cache hit vẫn dựng toàn bộ đầu vào OKF; ghi nhật ký mỗi tin | đọc CV 1 lần/request, `MatchingService.cached()` tra cache trước, 1 log/request (lô s13–s14) | p50 1258 → 152 ms; ×10: 4328 → 1398 ms |
| `GET /students/me/cv-review` | phần tóm tắt CV (highlights) tính lại mỗi lần | cache Redis highlights (READY/SKIPPED/FAILED, 10 phút, xoá khi CV đổi) | p50 284 → 21 ms; ×10: 2668 → 98 ms |

## 2. Độ trễ API (TC-PERF-API-001, 2026-12-06)

N = 30 lượt tuần tự + 30 lượt theo lô 10 đồng thời mỗi API; "lần đầu" = cache rỗng. Đơn vị ms. CV hư cấu: upload
trả lời 162 ms, PARSED sau 1 080 ms.

| API | Lần đầu | p50 | p95 | max | p50 (×10) | p95 (×10) | Lỗi |
|---|---|---|---|---|---|---|---|
| GET /home/summary | 21 | 16 | 22 | 24 | 60 | 80 | 0 |
| GET /jobs?page=1&size=20 | 20 | 22 | 27 | 30 | 77 | 116 | 0 |
| GET /jobs/:id | 15 | 16 | 27 | 29 | 76 | 116 | 0 |
| GET /students/me/profile | 28 | 16 | 29 | 31 | 67 | 114 | 0 |
| GET /match/recommended | 119 | 89 | 127 | 303 | 566 | 742 | 0 |
| GET /match?cvVersionId&jobId | 32 | 29 | 253 | 253 | 90 | 253 | 14 |
| GET /students/me/cv-review | 256 | 20 | 253 | 253 | 58 | 253 | 14 |
| GET /students/me/career/radar | 46 | 31 | 252 | 252 | 98 | 112 | 7 |
| GET /students/me/career/dna | 22 | 21 | 25 | 26 | 82 | 106 | 0 |
| GET /students/me/career/mobility | 27 | 23 | 27 | 29 | 74 | 108 | 0 |
| POST /match/simulate | 74 | 38 | 56 | 79 | 148 | 216 | 0 |

35 lỗi ở 3 API đều là mã `0` (kết nối bị ngắt, không phải lỗi HTTP 4xx/5xx), xảy ra liên tiếp ~250 ms trong cùng một
khoảng thời gian (PF-02). Các số p95 = 252–253 ms ở 3 dòng đó là thời gian của chính các lượt lỗi, không phải độ trễ thật.

### 2b. Lượt 2026-11-28 (trước s28)

| API | p50 | p95 | p50 (×10) | p95 (×10) |
|---|---|---|---|---|
| GET /home/summary | 32 | 75 | 171 | 243 |
| GET /jobs?page=1&size=20 | 61 | 115 | 295 | 536 |
| GET /match/recommended | 152 | 320 | 1 398 | 1 510 |
| GET /students/me/cv-review | 21 | 28 | 98 | 130 |
| POST /match/simulate | 57 | 864 | 220 | 1 038 |

`/match/recommended` khi 10 người gọi cùng lúc giảm từ p50 1 398 ms xuống 566 ms giữa hai lượt [Có khả năng cao: do
okf-2.1.0 đổi khoá cache nên lượt đầu tính mới, các lượt sau đọc cache; chưa tách riêng nguyên nhân].

### 2c. Từng giai đoạn AI (`ai_activity_logs`, 30 ngày tới 2026-12-06, chỉ lượt thành công)

| Giai đoạn | Đường | n | p50 | p95 | max |
|---|---|---|---|---|---|
| CV_PARSE (đọc CV) | tính mới | 110 | 1 950 | 7 686 | 23 417 |
| CV_PARSE | dùng lại kết quả (file trùng) | 15 | 146 | 954 | 954 |
| MATCH (một cặp CV–tin) | tính mới | 4 140 | 43 | 319 | 7 693 |
| MATCH | cache hit | 16 440 | 11 | 183 | 8 301 |
| RECOMMEND (gợi ý việc) | tính mới | 218 | 212 | 1 616 | 19 841 |
| CV_HIGHLIGHTS (LLM tóm tắt CV) | tính mới | 45 | 17 666 | 46 566 | 57 083 |
| ASSISTANT_CHAT (LLM) | tính mới | 25 | 2 094 | 12 275 | 15 752 |
| LEARNING_PLAN (LLM) | tính mới | 10 | 6 942 | 23 745 | 23 745 |
| ASSESSMENT_BANK (LLM tạo câu hỏi) | tính mới | 89 | 21 733 | 67 312 | 112 502 |
| ASSESSMENT_SOLVE (LLM kiểm câu hỏi) | tính mới | 81 | 55 028 | 146 522 | 240 679 |

Tỉ lệ lỗi cùng kỳ: MATCH 118/20 698 (0,6 %), ASSESSMENT_BANK 19/108 (18 %), LEARNING_PLAN 5/15, CV_HIGHLIGHTS 3/48,
ASSISTANT_CHAT 2/27, CV_PARSE 0/125, RECOMMEND 0/218. Các giai đoạn gọi LLM chạy nền qua RabbitMQ, người dùng không
phải chờ trên trang (trừ trợ lý).

## 3. Theo giai đoạn của luồng CV → gợi ý việc

| Giai đoạn | Đo | Số |
|---|---|---|
| Upload CV (HTTP 202, file đã vào MinIO, sự kiện đã xếp hàng) | 1 CV | 162 ms (12-06); 245 ms (11-28) |
| | 8 CV thật, 8 người cùng lúc (TC-CV-CONCURRENT-001, 2026-11-28) | trung vị 534, max 605 ms |
| Hàng đợi + đọc CV (server: `parsed_at − uploaded_at`) | 1 CV hư cấu DOCX | 1 080 ms (12-06), đo phía client, gồm chu kỳ hỏi 500 ms |
| Đọc CV trong AI (nhật ký, 110 lượt / 30 ngày) | `CV_PARSE` | p50 1 950, p95 7 686 ms |
| | 8 CV PDF cùng lúc | trung vị 8 688, max 10 745 ms; 8/8 PARSED, 0 lỗi |
| Chấm OKF một cặp (hàm thuần, không I/O) | 300 tin × 12 persona | p50 0.62, p95 0.68 ms (okf-2.1.0, 2026-12-06) |
| Chấm một cặp trong AI (nhật ký) | `MATCH` tính mới / cache hit | p50 43 / 11, p95 319 / 183 ms |
| Match một tin qua API khi đã có cache | `GET /match` | p50 29 ms (12-06) |
| Gợi ý việc (tối đa 30 tin, tính mới) ngay sau khi đọc CV | 8 người cùng lúc | 27 – 5 827 ms |
| Gợi ý việc khi đã có cache | `GET /match/recommended` | p50 89, p95 127 ms (12-06) |

Chi phí lớn nhất là **đọc CV** (vài giây, chủ yếu tách chữ PDF và đọc theo cột), không phải chấm điểm OKF (dưới 1 ms
mỗi cặp).

## 4. Phát hiện và giới hạn

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| PF-01 | 10 người gọi gợi ý việc cùng lúc: p50 tăng từ 89 lên 566 ms (12-06; 11-28: 152 → 1 398 ms). Core và AI mỗi bên chạy một tiến trình | Medium | ACCEPTED cho đồ án; thêm worker uvicorn / nhân bản Core nếu cần |
| PF-02 | Lượt 11-28: 13 lỗi = container vừa khởi động (thử lại 60/60 OK). Lượt 12-06: 35 lỗi mã `0` (kết nối bị ngắt) ở 3 API, chạy 1 phút sau deploy dù script đã chờ 10 lần `/health` OK | Low | OPEN — chạy lại `sscip-perf.cmd` sau khi hệ thống chạy ổn vài phút; nếu còn lỗi, xem log web/core cùng thời điểm |
| PF-03 | 11-28: p95 của `POST /match/simulate` 864 ms (p50 57) | Low | Không lặp lại ở lượt 12-06 (p95 56 ms, ×10 p95 216 ms) |
| PF-04 | Gợi ý việc ngay sau khi đọc CV có thể tới ~5.8 s (tính mới 30 tin, 8 người cùng lúc); các lần sau dùng cache | Low | ACCEPTED |
| PF-05 | p50/p95 theo từng giai đoạn AI | — | DONE (§2c) |
| PF-06 | ASSESSMENT_BANK lỗi 18 % và 1 tin nhắn trong dead-letter của hàng `ai.assessment-bank` | Low | OPEN — việc nền, không chặn người dùng; xem `/admin/ai-ops` |

## 5. Đo lại

1. `node scripts/e2e/api-latency.mjs` (tạo 1 sinh viên test mới với CV hư cấu; không xoá gì, không đổi cấu hình).
   Muốn đo cả API admin: đặt `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong cửa sổ cmd trước khi chạy (không ghi vào file).
2. Kết quả: `api-latency-report.md` (bảng §2) và `ai-stages.txt` (p50/p95 từng giai đoạn
   AI, SQL chỉ đọc `scripts/e2e/ai-stages.sql`).
3. Chép hai bảng vào đây với ngày đo.
