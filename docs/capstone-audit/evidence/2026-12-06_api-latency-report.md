# TC-PERF-API-001 — Độ trễ API (2026-12-06T01:49:53.281Z)

Một máy dev, dữ liệu demo. N = 30 lượt tuần tự + 30 lượt theo lô 10 đồng thời cho mỗi API; "lần đầu" = lượt đầu tiên (cache rỗng). Đơn vị ms.

CV hư cấu: upload trả lời 162 ms; PARSED sau 1080 ms (tính cả thời gian chờ hàng đợi). Tài khoản test: <test-account>.

| API | Lần đầu | p50 | p95 | max | p50 (x10) | p95 (x10) | Lỗi |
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

Một máy dev (Docker Desktop), dữ liệu demo; số đo trên máy này, không phải cam kết hiệu năng production.
