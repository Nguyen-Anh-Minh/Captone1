# Architecture Decision Records

Mỗi file ghi một quyết định kiến trúc: bối cảnh, quyết định, phương án đã cân nhắc, hệ quả. Quyết định mới → file mới, không sửa lịch sử; đổi ý → ADR mới ghi "Thay thế ADR-xxxx".

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-modular-monolith.md) | Core là modular monolith, AI là service riêng | Chấp nhận |
| [0002](0002-transactional-outbox.md) | Sự kiện bất đồng bộ qua transactional outbox + RabbitMQ | Chấp nhận |
| [0003](0003-data-ownership-and-ai-read-contract.md) | Core sở hữu schema; AI chỉ ghi bảng AI và chỉ đọc dữ liệu Core qua view | Chấp nhận |
| [0004](0004-okf-and-llm-behind-adapters.md) | OKF và LLM nằm sau adapter | Chấp nhận |
| [0005](0005-anonymous-talent-search.md) | Tìm ứng viên ẩn danh, đồng ý trước | Chấp nhận |
| [0006](0006-correlation-id-and-queue-health.md) | Correlation id xuyên suốt và theo dõi DLQ | Chấp nhận |
| [0007](0007-ocr-for-cv-images.md) | OCR cho CV dạng ảnh bằng Tesseract trong AI service, ảnh không gửi cho LLM | Chấp nhận |
| [0008](0008-multi-sector.md) | Mọi ngành nghề: nhóm ngành cho kỹ năng/tin/CV, gợi ý và lộ trình trong cùng ngành | Chấp nhận |
