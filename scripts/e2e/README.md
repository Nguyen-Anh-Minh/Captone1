# scripts/e2e — kiểm thử trên hệ thống đang chạy

Các script gọi API thật qua `http://localhost:3000/api/v1` (web → Core → RabbitMQ → AI → MySQL/MinIO), Node 20, không thêm thư viện.
Chỉ tạo tài khoản test mới; không xoá dữ liệu, không sửa code sản phẩm.

| Script | Nội dung |
|---|---|
| `career-intelligence-smoke.mjs` | Đọc CV, OKF okf-2, xếp hạng HR, RBAC (CV giả lập) |
| `api-latency.mjs` | **TC-PERF-API-001** (M10): p50/p95/max từng API (công khai, sinh viên, admin nếu có `ADMIN_EMAIL`/`ADMIN_PASSWORD`), tuần tự và 10 đồng thời, lần đầu (cache rỗng) tách riêng; thời gian tải CV → đọc xong. Tạo 1 tài khoản test mới với CV hư cấu. Chạy: `E:\Capstone1\_check\sscip-perf.cmd` |
| `ai-stages.sql` | **M10**: p50/p95/max từng giai đoạn AI (CV_PARSE, MATCH tính mới / cache hit, RECOMMEND) từ `ai_activity_logs`, 30 ngày gần nhất, chỉ đọc. `sscip-perf.cmd` chạy kèm |
| `cv-upload-concurrent.mjs` | **TC-CV-CONCURRENT-001**: 10 CV tải lên đồng thời. A = 1 sinh viên, 10 phiên bản vào cùng 1 CV; B = 10 sinh viên, mỗi người 1 CV. Ghi thời gian upload, thời gian AI xử lý (server `parsed_at − uploaded_at`), toàn vẹn dữ liệu (số phiên bản, `version_no` trùng, checksum từng file, chặn đọc chéo người dùng), matching sau xử lý, độ sâu hàng đợi |

## Chạy TC-CV-CONCURRENT-001

Trên máy có Docker (dùng Node 20 trong image `sscip-core`, không tải gì thêm):

```
E:\Capstone1\_check\sscip-cvperf.cmd
```

File lệnh này (nằm ngoài repo) tạm đặt `LLM_ALLOW_CV_CONTENT=false` để không gửi nội dung CV tới LLM bên ngoài, sau đó chạy script, kiểm tra toàn vẹn bằng SQL chỉ đọc, đếm object MinIO theo từng sinh viên test, ghi `docker stats`, rồi khôi phục `.env`.

Chạy trực tiếp: `CV_DIR=<thư mục CV> OUT_DIR=<thư mục báo cáo> node scripts/e2e/cv-upload-concurrent.mjs`. Các biến tuỳ chọn: `BASE_URL`, `POLL_TIMEOUT_S` (300), `POLL_INTERVAL_MS` (1000), `SCENARIOS` (`A,B`), `CV_INCLUDE_IMAGES=1`, `ADMIN_EMAIL`/`ADMIN_PASSWORD` (để lấy độ sâu hàng đợi).

Mật khẩu tài khoản test được sinh ngẫu nhiên mỗi lần chạy và không ghi ra đâu. Báo cáo không có tên file, nội dung CV hay dữ liệu cá nhân. Riêng `cv-map.local.json` (CV-xx → tên file) chỉ để dùng trên máy và **không được commit**, cũng như mọi CV gốc.

> Sau nâng cấp bảo mật (2026-12-19): đăng ký không còn trả `id`, xác thực email mặc định bật. Chạy các script e2e với Core có `REQUIRE_EMAIL_VERIFICATION=false` trong `.env`. Script đọc refresh token qua header `x-refresh-token-transport: body` vì Node không có cookie jar.
