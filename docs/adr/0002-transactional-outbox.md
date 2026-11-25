# ADR-0002: Sự kiện bất đồng bộ qua transactional outbox + RabbitMQ

**Bối cảnh.** Parse CV, sinh bộ câu, kế hoạch học, tóm tắt CV mất từ vài giây tới vài phút và có thể lỗi tạm thời (MinIO, Redis, Gemini 429/503). Người dùng không được chờ, và không được mất việc khi broker tạm tắt.

**Quyết định.** Core ghi thay đổi nghiệp vụ và một dòng `outbox_events` trong cùng transaction. Relay mỗi 2 giây lấy các dòng PENDING bằng `SELECT … FOR UPDATE SKIP LOCKED`, publish lên topic exchange `sscip.events`, đánh dấu SENT. Consumer idempotent; lỗi tạm thời → retry 30 s / 2 phút / 10 phút qua TTL queue, rồi vào `<queue>.dlq`.

**Phương án khác.** Publish trực tiếp sau commit: mất sự kiện nếu tiến trình chết giữa hai bước. Gọi HTTP đồng bộ tới AI: người dùng chờ, lỗi Gemini thành lỗi của request.

**Hệ quả.** At-least-once: consumer phải chịu được trùng (claim theo trạng thái, upsert). Nhờ SKIP LOCKED, chạy nhiều bản Core không publish trùng một dòng. Việc lỗi hẳn nằm trong DLQ — xem ADR-0006 về cách theo dõi.
