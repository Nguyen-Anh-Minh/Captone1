# 20 — Final Defense Readiness (Phase 15 §31)

**Kết luận: READY WITH KNOWN LIMITATIONS** về phần sản phẩm và kỹ thuật; **PARTIALLY READY — FIXES REQUIRED** về hồ sơ
quy trình và PowerPoint (thiếu tài liệu để kiểm, User Story chưa cập nhật, đóng góp thành viên chưa xác nhận). Không
gán tỉ lệ hoàn thành tổng thể vì không có mẫu số được định nghĩa.

| # | Câu hỏi | Trả lời |
|---|---|---|
| 1 | Đã hoàn thành chức năng nào? | Toàn bộ luồng chính của 3 vai trò có bằng chứng chạy thật (02 §1): đăng ký/đăng nhập, hồ sơ + nguyện vọng, tải CV + phiên bản + OCR, giải thích điểm OKF, gợi ý việc (thẻ vàng), lưu tin + việc đã lưu, phản hồi điểm, lộ trình, đánh giá, ứng tuyển, HR đăng tin + nháp server + xếp hạng + ATS + phỏng vấn + nhiều HR, Admin người dùng / doanh nghiệp / kiểm duyệt / tri thức / vận hành AI / danh mục model / nhật ký |
| 2 | Chưa xác minh? | Bước giao diện của TC-UM-17, TC-JB-11; TC-CV-16; UI mobile các phần s30; UI HR/Admin chưa audit riêng; thử nghiệm sự cố; quét dependency; tỉ lệ sót PII; độ chính xác số liệu dashboard Admin |
| 3 | Lỗi cũ đã sửa | 4 ca Fail (TC-UM-17, TC-AI-08, TC-JB-11, TC-JB-17); tràn ngang 375 px; số liệu giả `/skill-trends`; phiên bản OKF không đổi khi đổi quy tắc; chứng chỉ trong câu phủ định; lỗi CI migrations |
| 4 | Lỗi cũ còn | TC-AI-03 (chưa làm); CV scan / nhiều trang 2 cột; giới hạn gửi mail quên mật khẩu; cổng DB mở trên máy dev |
| 5 | Lỗi mới do cập nhật | D-01 (phiên bản prompt có `@` bị từ chối), D-02 (body > 100 KB trả 500); PF-02 (35 lỗi kết nối ngay sau deploy, chưa rõ nguyên nhân) |
| 6 | Kiến trúc / DB yếu ở đâu | Chung một DB (không phải microservices — phải nói đúng); không đối soát file ↔ DB; 6 bảng thừa; OpenSearch thừa; tài liệu triển khai mô tả TO-BE |
| 7 | AI / OKF hạn chế | Không có nhãn độc lập; ngưỡng liên quan heuristic; benchmark trên dữ liệu tổng hợp; LLM phụ thuộc quota |
| 8 | Bảo mật cần sửa | SR-01, SR-02, SR-03 (Medium/High theo môi trường); SR-08..11 |
| 9 | Chất lượng kiểm thử | Unit Core tốt (321/321); E2E + smoke chạy thật; test thủ công 168/179 (12/03) + retest 12/06; thiếu UI test tự động, thiếu fault-injection |
| 10 | Word / Excel cần cập nhật | User Story v1.1 (13 tính năng chưa có US); Test Case: cập nhật 4 ca Fail → kết quả retest, TC-CV-16 chạy lại, TC-AI-03 quyết định phạm vi; Architecture Design: sơ đồ AS-IS, bỏ "microservices"/Vercel; báo cáo cuối: số liệu từ 13 |
| 11 | PowerPoint cần đổi | Chưa có PowerPoint của nhóm để phân tích từng slide (15); dựng theo khung 21 slide chính thức của hướng dẫn ở 16 |
| 12 | Bằng chứng còn thiếu | 12 tài liệu trong gói RAR chưa giải nén để kiểm (Proposal, Plan, Backlog, Meeting, Reflection…); PowerPoint của nhóm; bảng đóng góp có chữ ký; cấu hình máy đo hiệu năng; Lighthouse |
| 13 | Ưu tiên trước bảo vệ | (1) commit s28–s30; (2) điền + ký bảng đóng góp, chuẩn bị slide AI usage; (3) User Story v1.1 + RTM; (4) retest UI 3 ca; (5) CV hư cấu cho demo; (6) build bản sửa D-01/D-02 (s32); (7) gửi PowerPoint để audit |
| 14 | Website sẵn sàng demo? | Có, theo kịch bản 19, với CV hư cấu và làm nóng 5 phút |
| 15 | Sẵn sàng bảo vệ? | READY WITH KNOWN LIMITATIONS (sản phẩm) / PARTIALLY READY (hồ sơ quy trình, slide) |
