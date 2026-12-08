# 17 — Speaker Notes (khung 21 slide của hướng dẫn)

Văn nói, nói theo ý, không đọc slide. Số liệu chỉ từ `13_MASTER_EVIDENCE_REGISTER.csv`. Người nói: NEED TEAM CONFIRMATION.

**1 Bìa.** "Nhóm C1SE.100, đề tài SCIP. Sản phẩm trả lời ba câu: em hợp việc nào, vì sao, và cần học gì." → *Chuyển:* "Bài gồm sáu phần."
**2 Nội dung.** Đọc nhanh 6 phần, nói ai trình bày phần nào. → "Trước hết là đội ngũ."
**3 Đội ngũ.** Mỗi người ≤ 10 giây: tên, vai trò Scrum, luồng phụ trách. → "Vấn đề nhóm giải quyết."
**4 Vấn đề.** Một câu chuyện: sinh viên nộp nhiều CV không phản hồi, không biết thiếu gì; HR đọc tay. Chỉ nêu số nếu Proposal có nguồn. → "Hiện đã có những công cụ nào?"
**5 Giải pháp hiện có.** So 3–4 tiêu chí, chỉ ra khoảng trống: điểm không giải thích, không lộ trình, CV gửi ra dịch vụ ngoài. → "Vì vậy mục tiêu của nhóm là…"
**6 Mục tiêu & phạm vi.** Mục tiêu đo được; ngoài phạm vi: OAuth, triển khai cloud, app mobile. → "Giải pháp."
**7 Giải pháp tổng quan.** Đọc câu giá trị; chỉ sơ đồ ngữ cảnh: ba vai trò, Gemini (chỉ nhận dữ liệu đã che), Ollama che PII tại chỗ. → "Mỗi vai trò làm được gì?"
**8 Tính năng theo vai trò.** Ba cột; nói rõ ★ là phần sẽ demo, và phân tích CV 4 điểm (TC-AI-03) là định hướng. → "Bên dưới là kiến trúc."
**9 Kiến trúc.** "Core là modular monolith NestJS, không phải microservices. Phần AI tách thành FastAPI vì đọc CV mất vài giây và cần thư viện Python. Việc nền đi qua outbox và RabbitMQ: không mất sự kiện khi DB đã commit, đổi lại trễ khoảng 2 giây." → "Dữ liệu và công nghệ."
**10 Công nghệ & dữ liệu.** Mỗi công nghệ một lý do. ERD: đơn ứng tuyển giữ id phiên bản CV; kết quả match khoá theo phiên bản CV và mã băm nội dung tin. → "Kỹ thuật cốt lõi."
**11 Kỹ thuật cốt lõi.** Đi theo pipeline. Ví dụ kế toán thuế: 69 %, khoảng 48–91 % vì 24 tháng kinh nghiệm mô tả quá ngắn; hệ thống không đoán khi thiếu dữ liệu. → "Điểm này tốt đến đâu?"
**12 Kết quả đánh giá.** Nói thẳng: chưa có nhãn độc lập. Trên 300 tin tổng hợp với nhãn tự đặt, NDCG@10 0,843 → 0,914; trên 8 cặp nhãn giả, Spearman giảm 0,969 → 0,920 — báo cả hai. → "Giờ xem sản phẩm chạy."
**13 Kịch bản demo.** Giới thiệu nhân vật và 4 bước; "sau mỗi bước em sẽ dừng ở màn hình kết quả." 
**14 Demo.** Một người thao tác, một người dẫn lời; báo trước rồi mới bấm; lỗi quá 30 giây → video dự phòng. Kết bằng một câu tóm tắt giá trị.
**15 Scrum.** Chỉ nói số sprint, giờ cam kết / hoàn thành, burndown **từ file Sprint Backlog thật**. → "Chất lượng."
**16 Kiểm thử.** Hai bảng riêng: tự động 321/321 Core; thủ công 168/179, 4 ca lỗi đã sửa, kiểm lại 06/12. Không có lỗi P0 đang mở. → "Về việc dùng AI."
**17 AI usage.** Trong sản phẩm: OKF không dùng LLM; Gemini cho trợ lý, câu hỏi, kế hoạch học; dữ liệu CV đi ra ngoài chỉ khi đã che và được bật. Trong quá trình: AI hỗ trợ viết phần lớn code giai đoạn cuối (49/108 commit), nhóm kiểm bằng unit test, smoke, chạy thật và đo lại mọi số. → "Rủi ro đã gặp."
**18 Rủi ro & bài học.** Ba rủi ro thật và cách xử lý (timeout gợi ý việc; CI đỏ; điểm 48 % sai do đọc CV 2 cột). Bài học: đo trên hệ thống thật trước khi kết luận. → "Đối chiếu với mục tiêu."
**19 Kết quả vs mục tiêu.** Đọc bảng: đạt / chưa đạt, có số. → "Những gì còn thiếu."
**20 Hạn chế & hướng phát triển.** 3 bước theo thứ tự ưu tiên. → "Cảm ơn hội đồng."
**21 Hỏi đáp.** Giữ màn hình QR trong lúc hỏi đáp.
