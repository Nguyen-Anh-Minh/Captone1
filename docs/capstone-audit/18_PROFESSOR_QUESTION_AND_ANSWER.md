# 18 — Câu hỏi phản biện & trả lời (dựa trên hệ thống thực tế, 2026-12-06)

Cột: **Ngắn** = câu nói trước hội đồng · **Kỹ thuật** · **Bằng chứng** · **Hạn chế cần thừa nhận** · **Hỏi tiếp có thể gặp**.

## A. Software Architecture & Database (20)

| # | Câu hỏi | Ngắn | Kỹ thuật | Bằng chứng | Hạn chế | Hỏi tiếp |
|---|---|---|---|---|---|---|
| A1 | Kiến trúc của nhóm là gì? | Modular monolith + một AI service | Core NestJS 18 module một process; AI FastAPI; chung MySQL, AI đọc qua view | `docker-compose.yml`, ADR-0001/0003 | Không phải microservices | Vì sao không microservices? |
| A2 | Vì sao không microservices? | Nhóm 5 người, một DB nhất quán quan trọng hơn | Microservices cần DB riêng, đồng bộ dữ liệu, giám sát phân tán | ADR-0001 | Core lớn dần | Khi nào sẽ tách? |
| A3 | Vì sao tách AI? | Xử lý CV mất giây và cần thư viện Python | pdfplumber, Tesseract, Ollama; AI chết thì nghiệp vụ khác vẫn chạy | 03 §4 | Thêm hợp đồng dữ liệu | AI chết thì người dùng thấy gì? |
| A4 | AI chết thì sao? | Đăng nhập, tin, đơn vẫn chạy; điểm báo "tạm chưa tính" | Lỗi HTTP nội bộ được bắt; CV nằm hàng đợi | 07 §2 | Chưa làm thử nghiệm tắt AI | Đã thử chưa? |
| A5 | Outbox giải quyết gì? | Không mất sự kiện khi DB đã commit | Ghi sự kiện trong cùng transaction, relay 2 s | `messaging.service.ts:97` | Trễ ~2 s | Gửi trùng thì sao? |
| A6 | Gửi trùng sự kiện? | Consumer bỏ qua việc đã làm | Parse bỏ qua nếu đã PARSED cùng file + parser; match upsert | `handlers.py:114` | Idempotency chưa có bảng chung | DLQ dùng thế nào? |
| A7 | DLQ dùng thế nào? | Quá số lần retry thì vào `.dlq`, Admin thấy | Hàng retry TTL, dead-letter | `runner.py:59-64`, `/admin/ai-ops` | Chưa có nút phát lại từ DLQ | — |
| A8 | Sao AI đọc chung DB? | Đơn giản, nhất quán, qua view có phiên bản | `v_ai_*` | migration 0019 | Ràng buộc schema hai bên | Đổi bảng thì AI có vỡ? |
| A9 | Cache ở đâu, có stale? | Redis trong AI; khoá chứa phiên bản mọi đầu vào | CV version, content_hash, okf version, ontology hash | `matching.py:_model_key` | Chưa thử Redis chết | TTL bao lâu? (24 h) |
| A10 | Một CV có nhiều phiên bản? | Có, version_no tăng, UNIQUE | `uq_cv_versions_cv_version` | 04 §2 | Một CV đang dùng / sinh viên | Upload đồng thời? |
| A11 | Upload đồng thời có trùng phiên bản? | Không: thử 8 file cùng lúc | khoá hàng + UNIQUE | E-17 | n = 8 | 100 file? (chưa đo) |
| A12 | Đơn giữ CV nào? | Đúng phiên bản lúc nộp | `applications.cv_version_id` FK | 04 Q3 | — | CV xoá thì file? |
| A13 | Xoá tài khoản? | Xoá mềm, khôi phục được | `users.deleted_at`, token bị chặn ngay | 0033, E-27 | 53 FK cascade nếu xoá tay | — |
| A14 | File lưu mà DB lỗi? | Xoá file bù | best-effort | `cvs.service.ts:194` | Có thể sót file | Có đối soát? (chưa) |
| A15 | Sửa tin thì điểm cũ? | Mã băm nội dung đổi → tính lại | content_hash gồm level, lĩnh vực, bằng cấp | `job-rules.spec.ts` | Dòng cũ không xoá | — |
| A16 | Chống ghi đè đồng thời? | row_version, contentHash 409 | Admin sửa user, kiểm duyệt tin | 04 §4 | Không đặt isolation riêng | Deadlock? (chưa đo) |
| A17 | Index cho tìm việc? | FULLTEXT ngram + (status, field, published_at) | MySQL 8.4 | `0001:157` | OpenSearch có trong compose nhưng không dùng | Vì sao không OpenSearch? |
| A18 | Migration an toàn thế nào? | Chỉ thêm, có down, thử trên bản sao DB trước deploy | pipeline 6 bước | `run.log` 2026-12-06 | — | Rollback thật đã thử? (CI revert 8) |
| A19 | Mở rộng thế nào? | Nhân bản Core/AI sau load balancer, tách DB đọc | Core stateless trừ bộ đếm đăng nhập trong RAM | `login-throttle.ts` | Bộ đếm RAM không chia sẻ | — |
| A20 | Triển khai ở đâu? | Hiện chỉ Docker Compose trên máy dev | — | 03 §3 | Tài liệu cũ ghi Vercel/Railway là hướng tương lai | — |

## B. Nghiệp vụ, AI, thuật toán (20)

| # | Câu hỏi | Ngắn | Kỹ thuật | Bằng chứng | Hạn chế | Hỏi tiếp |
|---|---|---|---|---|---|---|
| B1 | Khác gì trang việc làm khác? | Điểm có giải thích + khoảng + điều kiện bắt buộc + lộ trình | OKF theo tiêu chí | 05 §3 | Chưa so với sản phẩm thật | — |
| B2 | Vì sao không để LLM chấm? | Cần lặp lại và giải thích | OKF hàm thuần | `engine.py` | Quy tắc thủ công | LLM dùng ở đâu? |
| B3 | LLM dùng ở đâu? | Trợ lý, sinh câu hỏi, kế hoạch học, tóm tắt CV (đang tắt) | Gemini qua gateway, fallback | `config.py:24-30` | Phụ thuộc mạng/quota | — |
| B4 | Công thức điểm? | Tổng có trọng số các tiêu chí áp dụng | 40/25/15/10/10, chia lại; provisional = low + 0,5(high−low) | 05 §3 | Trọng số chưa hiệu chỉnh | Ví dụ? |
| B5 | Ví dụ cụ thể? | Kế toán thuế 69 % [48; 91] | kỹ năng .4 + KN .25 + lĩnh vực .044 | E-23 | Dữ liệu tổng hợp | — |
| B6 | Cùng input cùng điểm? | Có | không I/O, không ngẫu nhiên | `test_okf_v2.py`, PB-JB11 | — | — |
| B7 | Android có tính là iOS? | Không, chỉ liên quan một phần | SIMILAR 0,4 | `test_android_is_not_ios` | Trọng số quan hệ do người đặt | Ai đặt quan hệ? (Admin tri thức) |
| B8 | CV thiếu dữ liệu cho 0 điểm? | Không, cho UNKNOWN và khoảng rộng | [0,1] | `test_experience_states` | Người dùng có thể thấy khoảng rộng khó hiểu | — |
| B9 | Thiếu yêu cầu bắt buộc mà điểm cao? | Eligibility báo riêng, HR thấy | không trừ, không bù | test "cannot be bought back" | — | HR có thấy ứng viên đó? (có, nhóm riêng) |
| B10 | Kinh nghiệm liên quan tính sao? | Mỗi mục được gắn trực tiếp / một phần / chưa rõ / không liên quan | chức danh + kỹ năng chuyên ngành + quan hệ | SCORING §3a | Ngưỡng heuristic | — |
| B11 | Câu "chưa biết Java" có bị tính là biết? | Không | bỏ mệnh đề phủ định, cùng danh sách ở parser và OKF | `test_cv_negation.py` | Rule-based | Tiếng Anh? (có) |
| B12 | Độ chính xác bao nhiêu? | Chưa có con số độ chính xác | chỉ có benchmark nhãn tự đặt | E-20..22 | Nhãn độc lập chưa có | Khi nào có? (runbook M11) |
| B13 | Vì sao Spearman giảm? | 8 cặp nhãn giả, không có ý nghĩa | báo để không giấu | E-22 | — | — |
| B14 | PII xử lý thế nào? | Che hai lớp, lỗi thì không gửi | regex + Ollama local | `pii.py` | Chưa đo tỉ lệ sót | — |
| B15 | CV scan? | Tesseract vie+eng trong container | ≤ 3 trang | `ocr.py` | Scan nhiều cột đọc sai thứ tự | — |
| B16 | HR tìm ứng viên có xâm phạm riêng tư? | Chỉ người bật cho phép; ẩn danh tới khi đồng ý | `talent_invitations` | ADR-0005 | — | — |
| B17 | Lộ trình học lấy từ đâu? | Kỹ năng thiếu của tin đang mở + kế hoạch do LLM | `students/me/roadmap` | — | Kế hoạch LLM có thể sai → cần sinh viên tự đánh giá | — |
| B18 | Câu hỏi đánh giá do AI tạo có đáng tin? | Admin phải duyệt; chưa duyệt tính thấp hơn | `/admin/assessment-banks` | — | 18 % lượt tạo lỗi | — |
| B19 | Nguyện vọng có ảnh hưởng điểm? | Không, hiện riêng | `preference-fit.ts` | — | — | Vì sao? (điểm là phù hợp chuyên môn) |
| B20 | Giá trị cho HR? | Xếp hạng có giải thích, nhóm thiếu dữ liệu tách riêng, cùng số với sinh viên | `talent.service.ts` | E2E | Chưa có HR thật dùng thử | — |

## C. Software Process & Quality (20)

| # | Câu hỏi | Ngắn | Kỹ thuật | Bằng chứng | Hạn chế | Hỏi tiếp |
|---|---|---|---|---|---|---|
| C1 | Nhóm làm Scrum thế nào? | NEED TEAM INPUT | — | thiếu Sprint Backlog, biên bản | Không có bằng chứng trong file hiện có | Sprint Goal? |
| C2 | Truy vết yêu cầu → test? | RTM theo PB-ID | `11_REQUIREMENT_TRACEABILITY.csv` | PB từ test case | Nhiều PB chưa có US | Vì sao US không cập nhật? |
| C3 | DoD là gì? | Lint + unit + build + thử migration + smoke + tài liệu | pipeline | `run.log` | Chưa ghi thành văn bản DoD | — |
| C4 | Bao nhiêu test? | Tự động 321 Core; thủ công 179 ca — báo riêng | — | 09 | AI full suite đo lần cuối 11-27 | — |
| C5 | Vì sao không gộp tỉ lệ pass? | Phạm vi khác nhau | — | 09 | — | — |
| C6 | 4 ca Fail xử lý ra sao? | Đã sửa, kiểm lại 12/06 | API + UI một phần | 09 §3 | 2 ca còn bước UI | — |
| C7 | Quản lý lỗi? | Tài liệu audit + backlog ưu tiên | `14_*.csv` | — | Không dùng Issue tracker | — |
| C8 | Quản lý rủi ro? | Risk register + audit | `CONTINUOUS_ARCHITECTURE_RISK_REGISTER.md` | — | Không có lịch rà định kỳ có bằng chứng | — |
| C9 | Code review? | Qua PR (33 PR) | GitHub | `git log --merges` | Không thấy bình luận review trong repo | — |
| C10 | CI có gì? | 4 job: core, ai (+gate OKF), web, migrations | `ci.yml` | — | — | Có lần CI đỏ? (có, đã sửa b161a89) |
| C11 | Hiệu năng đo thế nào? | Script p50/p95, 30 lượt, 10 đồng thời | `api-latency.mjs` | E-11 | Một máy | — |
| C12 | Có test bảo mật? | Thử 403/401 thật + đọc code | 06 | — | Không có pentest, chưa scan dependency | — |
| C13 | Dùng AI thế nào? | Viết code, nhóm kiểm và quyết định | 49/108 commit | E-28 | Đóng góp cá nhân khó tách | Ai hiểu phần nào? |
| C14 | Làm sao chắc AI không bịa số? | Mọi số có file gốc và ngày đo | Evidence register | 13 | — | — |
| C15 | Thay đổi yêu cầu quản lý sao? | ADR + IMPLEMENTATION_PLAN | `docs/adr`, plan | — | US chưa cập nhật | — |
| C16 | Chất lượng theo chuẩn nào? | Ánh xạ ISO/IEC 25010 | 09 §4 | — | Không phải chứng nhận | — |
| C17 | Ước lượng công việc? | NEED TEAM INPUT | — | — | Không có dữ liệu thật | — |
| C18 | Bài học quy trình? | Đo trước khi tối ưu; kiểm trên hệ thống thật | E2E tìm lỗi timeout 30 s | — | — | — |
| C19 | Test case còn đúng không? | TC-CV-16 cũ, TC-AI-03 lệch phạm vi | 09 | — | — | — |
| C20 | Sẵn sàng bảo vệ? | Sẵn sàng với giới hạn đã biết | 20 | — | — | — |

## D. Câu hỏi riêng theo vai trò (5 câu / người — gán tên sau khi chốt 12 §4)

| Vai trò | Câu hỏi |
|---|---|
| Leader / SM | 1) Sprint nào trễ và vì sao? 2) Quyết định tách AI đưa ra khi nào, ai duyệt? 3) Cách bạn kiểm phần code do AI viết? 4) Phân công khi một người không có commit? 5) DoD của nhóm? |
| BE-1 (auth, hồ sơ, CV) | 1) Refresh token xoay vòng thế nào? 2) Khoá tài khoản có hiệu lực ngay ra sao? 3) Kiểm loại file bằng gì? 4) Upload đồng thời không trùng phiên bản nhờ đâu? 5) Consent 428 đặt ở đâu? |
| BE-2 (việc làm, đơn, admin, DB) | 1) Vì sao đơn giữ cv_version_id? 2) content_hash gồm gì? 3) Kiểm duyệt 409 khi nào? 4) Xoá mềm khác xoá cứng ra sao? 5) Migration 0039 thêm gì, down làm gì? |
| BE-3 (AI) | 1) Đi qua ví dụ 69 %. 2) Android vs iOS. 3) Che PII lỗi thì sao? 4) Khoá cache gồm gì? 5) Vì sao Spearman mẫu giảm? |
| FE-1 / FE-2 | 1) Middleware có phải bảo mật? 2) Trạng thái "chưa đủ dữ liệu" hiển thị sao? 3) Thẻ vàng chọn việc nào? 4) Nháp tin lưu ở đâu? 5) Cách kiểm tràn ngang mobile? |
