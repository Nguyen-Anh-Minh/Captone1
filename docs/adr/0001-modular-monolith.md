# ADR-0001: Core là modular monolith, AI là service riêng

**Bối cảnh.** Nhóm 5 người, 12 tuần, một môi trường Docker Compose. Nghiệp vụ (tài khoản, CV, tin, đơn, đánh giá) gắn chặt với nhau và cần transaction; phần AI dùng hệ sinh thái Python (pdfplumber, rapidfuzz, LLM SDK) và có tải khác hẳn (parse file, gọi LLM chậm).

**Quyết định.** Core là một ứng dụng NestJS chia module theo bounded context; module chỉ gọi nhau qua service được export. AI tách thành service FastAPI riêng, không mở cổng ra ngoài, chỉ Core gọi được.

**Phương án khác.** (a) Microservices theo từng context: chi phí vận hành, transaction phân tán và hợp đồng API vượt quá quy mô nhóm. (b) Một monolith Python hoặc Node gồm cả AI: phải chọn một ngôn ngữ kém hợp cho nửa còn lại, và tác vụ AI chậm sẽ chiếm tài nguyên của API nghiệp vụ.

**Hệ quả.** Một transaction cho nghiệp vụ + sự kiện; triển khai đơn giản. Ranh giới module chỉ được giữ bằng quy ước và review (chưa có lint kiểm tra import). Nếu cần tách một module ra service, ranh giới export là chỗ cắt.
