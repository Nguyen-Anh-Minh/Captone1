# ADR-0006: Correlation id xuyên suốt và theo dõi DLQ

**Bối cảnh.** Một thao tác đi qua Web → Core → outbox → RabbitMQ → AI → RabbitMQ → Core. Khi lỗi, log từng container rời rạc; tin nhắn vào DLQ không ai biết.

**Quyết định.**
- Core gán `x-request-id` cho mỗi request (nhận lại nếu client gửi hợp lệ), trả trong header và trong body lỗi (`requestId`), ghi trong log lỗi.
- `AiClient` chuyển tiếp `x-request-id` sang AI; AI ghi `[req <id>]` ở mọi dòng log.
- Sự kiện mang `traceId`; consumer của Core và AI chạy handler với id đó, nên sự kiện AI phát tiếp vẫn giữ cùng id.
- `GET /admin/queues` trả số tin đang chờ và số tin trong DLQ của từng queue; trang Admin hiển thị và cảnh báo khi DLQ > 0.

**Hệ quả.** Tìm một sự cố bằng `docker compose logs core ai | Select-String <id>`. Chưa có tracing chuẩn (OpenTelemetry) — đủ cho quy mô hiện tại.
