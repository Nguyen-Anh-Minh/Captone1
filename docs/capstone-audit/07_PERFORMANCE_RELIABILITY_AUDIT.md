# 07 — Performance & Reliability Audit (Phase 7)

Nguồn số liệu gốc: `docs/evaluation/PERFORMANCE_REPORT.md`, `E:\Capstone1\_check\perf\` (`api-latency-report.json`,
`ai-stages.txt`), `E:\Capstone1\_check\cvperf*\` (TC-CV-CONCURRENT-001). Không chạy thêm tải trong lượt audit này (đã
có số đo cùng ngày).

**Môi trường đo**: một máy Windows, Docker Desktop (WSL2 giới hạn RAM 5 GB, `.wslconfig` đặt 2026-11-28), dữ liệu demo
~386 tin đang tuyển, LLM Gemini qua Internet. Cấu hình CPU của máy: **NOT VERIFIED** (chưa ghi lại). Commit: HEAD
`9239bc3` + thay đổi chưa commit (s29 khi đo 12-06 08:49; s30 deploy sau lúc 09:15).

## 1. Kết quả đã đo

| ID | Phép đo | Ngày | Cấu hình | Kết quả | Lỗi |
|---|---|---|---|---|---|
| P-01 | 11 API, 30 lượt tuần tự + 30 lượt theo lô 10 đồng thời | 2026-12-06 08:49 | `api-latency.mjs`, 1 sinh viên hư cấu | p50 16–89 ms tuần tự; `/match/recommended` p50 89 / p95 127 ms, ×10 p50 566 / p95 742 ms | 35 lỗi mã 0 (mất kết nối) ở 3 API — chạy 1 phút sau deploy (PF-02) |
| P-02 | Cùng phép đo | 2026-11-28 | như trên | `/match/recommended` ×10 p50 1 398 ms | 13 lỗi = container vừa khởi động |
| P-03 | 8 CV PDF thật, 1 sinh viên, đồng thời | 2026-11-28 | TC-CV-CONCURRENT-001 A | upload 706–929 ms; AI xử lý p50 10 470 ms, max 14 122 ms; 8/8 PARSED | 0 |
| P-04 | 8 CV, 8 sinh viên, đồng thời | 2026-11-28 | kịch bản B | upload trung vị 534 ms; AI p50 8 688 ms, max 10 745 ms; 8/8 PARSED; gợi ý ngay sau parse 27–5 827 ms | 0 |
| P-05 | Từng giai đoạn AI (nhật ký 30 ngày) | tới 2026-12-06 | `scripts/e2e/ai-stages.sql` | CV_PARSE p50 1 950 / p95 7 686 ms (n 110); MATCH tính mới 43 / 319 ms (n 4 140), cache hit 11 / 183 ms (n 16 440); RECOMMEND 212 / 1 616 ms; LLM: highlights p50 17,7 s, trợ lý 2,1 s | MATCH lỗi 0,6 %; tạo bộ câu hỏi 18 % |
| P-06 | Hàm OKF thuần | 2026-12-06 | 300 tin × 12 persona | p50 0,62 / p95 0,68 ms | — |
| P-07 | RAM container lúc tải CV | 2026-11-28 | `docker stats` | MySQL ~326 MiB, MinIO ~162 MiB, web ~55 MiB, AI ~85 MiB (mẫu) | — |

**Chưa đo**: 5 / 10 / 20 CV đồng thời theo đúng bậc của đề bài (đã đo 8); throughput (req/s); hàng đợi chờ (queue
waiting time) tách riêng; CPU từng container trong suốt lượt đo; tải giao diện (Lighthouse). Không được suy ra khả năng
phục vụ 500–1000 người từ các số trên.

## 2. Reliability

| Tình huống | Hành vi theo code | Đã thử thật? |
|---|---|---|
| Khởi động, health | Core `/health`; compose healthcheck cho mysql, redis, rabbitmq, core, ai; pipeline chờ `CORE_HEALTHY` | Có (mỗi deploy) |
| AI Service chết | Đăng nhập, tin, đơn, hồ sơ, HR, Admin vẫn chạy; điểm/gợi ý báo "tạm thời chưa tính được"; CV ở hàng đợi chờ | Chưa thử tắt AI |
| RabbitMQ chết | Outbox giữ sự kiện ở PENDING, relay gửi lại khi kết nối lại | Chưa thử |
| Redis chết | Cache degrade: miss/no-op + cảnh báo, không lỗi (`ai/app/adapters/cache.py`) | Chưa thử |
| MinIO chết | Upload lỗi trước khi ghi DB | Chưa thử |
| Gemini lỗi / hết quota | Thử model kế tiếp; hết → thông báo tiếng Việt (`describe_failure`) | Có trong log (lỗi LLM 2–19 lượt / 30 ngày) |
| Ollama không chạy | Không gửi LLM (fail-closed) | Có test `test_pii_ollama.py` |
| Retry / DLQ | Hàng retry có TTL, quá hạn vào `.dlq`; Admin thấy số `dead` | Có: `ai.assessment-bank` dead = 1 (smoke 12-06) |
| Trùng sự kiện | Parse: bỏ qua nếu đã PARSED cùng file + PARSER_VERSION; match: upsert | Một phần |
| Graceful shutdown | `app.enableShutdownHooks()` (Core) | Chưa thử |
| Giám sát | `/admin/ai-ops` (hàng đợi, CV kẹt, lỗi AI, độ trễ), `x-request-id` xuyên Core | Có |

Điểm yếu cần nói khi bảo vệ: chưa làm thử nghiệm sự cố (tắt từng thành phần); PF-02 (mất kết nối ngay sau deploy)
chưa rõ nguyên nhân.
