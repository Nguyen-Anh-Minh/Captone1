# SMART CAREER & INTERNSHIP PLATFORM (SSCIP)
# OPEN DECISIONS & ARCHITECTURAL TRADE-OFFS

**Document Version:** 1.0  
**Date:** 2026-10-29  
**Status:** PENDING STAKEHOLDER APPROVAL  

Tài liệu này ghi nhận 8 vấn đề kỹ thuật và nghiệp vụ quan trọng cần thảo luận và xin phê duyệt chính thức từ Product Owner, Giảng viên Hướng dẫn hoặc Nhóm Phát triển. Trong thời gian chờ phê duyệt, mã nguồn sẽ thiết kế theo hướng trừu tượng hóa (Interface / Feature Flag / Config-driven) để không gây cản trở tiến độ.

---

## 1. OKF CONTRACT (INPUT, SCORING SCALE, VERSION STRING)

### Bối cảnh:
OKF (Ontology-based Knowledge Framework) là thành phần lõi tính điểm Match Score giữa CV ứng viên và bản tin tuyển dụng (JD). Hiện tại AI Service đang sử dụng `backend/ai/app/okf/contract.py` ở chế độ stub.

### Các lựa chọn:
- **Lựa chọn A (Thang điểm 0 - 1.0 Chuẩn hoá):** Input gồm JSON profile + job skills, output trả về float `score` (0.0 đến 1.0), `scale_max: 1.0`, `version: "okf-v1.0"`. Quy đổi điểm hiển thị cho người dùng: `displayScore = round(score * 100)`.
- **Lựa chọn B (Thang điểm 0 - 100 Trực tiếp):** Output trả về số nguyên `score` (0 - 100), `scale_max: 100`.
- **Lựa chọn C (Đa chiều / Trọng số động):** Output gồm điểm tổng và điểm thành phần (`skills_match`, `experience_match`, `education_match`).

### Ưu và Nhược điểm:
- *Lựa chọn A:* Chuẩn hoá toán học tốt, phù hợp mô hình cosine/Jaccard, dễ mở rộng thuật toán; cần nhân 100 khi hiển thị UI.
- *Lựa chọn B:* Đơn giản, trực quan; khó điều chỉnh khi tích hợp thêm các trọng số phụ.
- *Lựa chọn C:* Minh bạch cao cho người dùng nhưng yêu cầu thuật toán OKF hỗ trợ chi tiết.

### Ảnh hưởng kỹ thuật:
Ảnh hưởng trực tiếp đến `backend/ai/app/okf/adapter.py`, `backend/core/src/modules/match/match.ts` và bảng `match_results`.

### Đề xuất của Senior Architect:
Áp dụng **Lựa chọn A** kết hợp khả năng mở rộng của **Lựa chọn C** (Adapter chấp nhận cả điểm tổng 0.0 - 1.0 và mảng `factors` chi tiết nếu OKF cung cấp). Phiên bản mặc định: `"okf-1.0.0"`.

### Quyết định cần phê duyệt:
- Xác nhận contract JSON cuối cùng giữa nhóm và bên cung cấp thuật toán OKF.
- Thống nhất thang điểm hiển thị (0-100 hay 0-10).

---

## 2. LLM PROVIDER VÀ NGÂN SÁCH

### Bối cảnh:
Các tính năng nâng cao (Gợi ý sửa CV - ST-07, Phỏng vấn thử - ST-13, Phân tích khoảng cách kỹ năng - ST-12) cần sử dụng Large Language Model.

### Các lựa chọn:
- **Lựa chọn A (Google Gemini API - 1.5 Flash / 2.0):** Tận dụng gói miễn phí (Free Tier: 15 RPM) hoặc chi phí cực thấp, tốc độ sinh phản hồi nhanh.
- **Lựa chọn B (OpenAI API - GPT-4o-mini):** Hệ sinh thái phổ biến, chất lượng tiếng Việt tốt; yêu cầu trả phí theo token nạp trước (Credit).
- **Lựa chọn C (Self-hosted Local LLM - Ollama / vLLM với Qwen 2.5 / Llama 3):** Hoàn toàn miễn phí bản quyền API, bảo mật dữ liệu tuyệt đối; yêu cầu GPU máy chủ mạnh (tối thiểu 16GB VRAM) và cấu hình phức tạp.
- **Lựa chọn D (Mock / Rule-based Fallback):** Không tốn chi phí, hoạt động ngoại tuyến phục vụ kiểm thử và demo cơ bản.

### Ưu và Nhược điểm:
- *Lựa chọn A:* Tối ưu nhất về chi phí và chất lượng cho dự án sinh viên/khóa luận.
- *Lựa chọn C:* An toàn dữ liệu nhưng rủi ro cao về tài nguyên máy chủ Docker của sinh viên.

### Ảnh hưởng kỹ thuật:
Được đóng gói trong `backend/ai/app/llm_gateway.py` thông qua biến môi trường `LLM_PROVIDER` (`gemini` | `openai` | `ollama` | `mock`).

### Quyết định hiện tại (2026-11-06):
Trợ lý nghề nghiệp của sinh viên dùng **Gemini Interactions API** qua `LlmGateway`; `LLM_PROVIDER=gemini`, khóa bí mật chỉ nằm trong `.env`, và không gửi yêu cầu nếu thiếu khóa. Chat được giới hạn theo tài khoản STUDENT, lưu lịch sử trong MySQL; PII được che trước khi gửi, request provider đặt `store=false`. CV parser hiện vẫn dùng rule-based và không gửi toàn bộ CV lên Gemini.

### Còn cần xác nhận:
- Cách vận hành production (key/quota/billing) và chính sách lưu/xóa lịch sử chat trong MySQL.

---

## 3. EMBEDDING MODEL CHO SEMANTIC SEARCH (ST-09)

### Bối cảnh:
Semantic Search tìm kiếm tin tuyển dụng theo ngữ nghĩa dựa trên vector embedding.

### Các lựa chọn:
- **Lựa chọn A (Thư viện Local Python Sentence-Transformers):** Model `all-MiniLM-L6-v2` (dimension 384) hoặc `paraphrase-multilingual-MiniLM-L12-v2` (dimension 384/768). Chạy trực tiếp trong container AI Service.
- **Lựa chọn B (Cloud Embedding API):** Google `text-embedding-004` (dimension 768) hoặc OpenAI `text-embedding-3-small` (dimension 1536).
- **Lựa chọn C (MySQL 8.4 Full-Text Search kết hợp Boolean Mode):** Không dùng vector embedding, sử dụng MySQL Fulltext index trên các cột `title`, `description`, `requirements`.

### Ưu và Nhược điểm:
- *Lựa chọn A:* Chạy offline, không tốn tiền API, hỗ trợ tiếng Việt ở mức khá; làm tăng dung lượng Docker image của AI Service (~500MB).
- *Lựa chọn B:* Chất lượng cao nhất; phụ thuộc mạng và chi phí token.
- *Lựa chọn C:* Đơn giản nhất, không cần model bên ngoài; không nhận diện được đồng nghĩa sâu.

### Ảnh hưởng kỹ thuật:
Xác định kích thước cột lưu trữ vector trong bảng `job_embeddings` và `cv_embeddings` (`dimension: 384` hay `768`).

### Đề xuất của Senior Architect:
Triển khai **Lựa chọn A** (`sentence-transformers` đa ngôn ngữ) nếu chọn ST-09, song song với **Lựa chọn C** làm bộ lọc cơ bản trong MySQL 8.4.

### Quyết định cần phê duyệt:
- Xác nhận kích thước vector embedding (khuyến nghị: 768).

---

## 4. AI CONSENT: ĐIỀU KHOẢN, NHÀ CUNG CẤP & CONTACT EMAIL (ST-20)

### Bối cảnh:
Quy định bảo vệ dữ liệu (GDPR / Nghị định 13/2023/NĐ-CP) yêu cầu ứng viên phải chấp thuận điều khoản xử lý dữ liệu trước khi AI trích xuất CV hoặc gửi nội dung cho bên thứ ba.

### Các lựa chọn:
- **Nội dung điều khoản:** Nêu rõ mục đích xử lý: trích xuất kỹ năng, so khớp việc làm, gợi ý cải thiện CV.
- **Cam kết không chia sẻ:** Dữ liệu cá nhân (tên, số điện thoại, email) được che chắn (PII Masking) trước khi gọi LLM.
- **Email tiếp nhận thắc mắc:** Cần chỉ định email chính thức của dự án (ví dụ: `privacy@smartcareer.edu.vn` hoặc email nhóm).

### Đề xuất của Senior Architect:
Cung cấp màn hình Modal Consent tại bước đầu tiên khi sinh viên truy cập tính năng CV, lưu timestamp `ai_consent_at` và version điều khoản vào bảng `candidate_profiles` và `cv_processing_consents`.

### Quyết định cần phê duyệt:
- Nội dung văn bản điều khoản pháp lý và email liên hệ chính thức.

---

## 5. QUYẾT ĐỊNH D-1: CHỈNH SỬA TIN TUYỂN DỤNG ĐÃ DUYỆT CÓ CẦN DUYỆT LẠI KHÔNG?

### Bối cảnh:
Khi doanh nghiệp chỉnh sửa tin tuyển dụng đã ở trạng thái `PUBLISHED`:
- Nếu sửa đổi nội dung quan trọng (tiêu đề, yêu cầu, lương), tin có thể bị lạm dụng để đăng nội dung sai lệch sau khi đã được Admin duyệt.

### Các lựa chọn:
- **Lựa chọn 1 (Bắt buộc duyệt lại):** Khi HR sửa tin `PUBLISHED`, hệ thống tự động chuyển trạng thái về `PENDING`, ẩn tin khỏi kết quả tìm kiếm cho đến khi Admin duyệt lại.
- **Lựa chọn 2 (Chỉ duyệt lại khi đổi trường cốt lõi):** Nếu chỉ sửa `benefits`, `salary`, `deadline` thì giữ `PUBLISHED`. Nếu sửa `title`, `description`, `requirements`, `skills` thì chuyển về `PENDING`.
- **Lựa chọn 3 (Không cần duyệt lại - Giữ nguyên PUBLISHED):** Bắn event `job.updated` để re-index và re-calculate match score, ghi log audit cho Admin kiểm tra hậu kiểm.

### Ưu và Nhược điểm:
- *Lựa chọn 1:* An toàn tuyệt đối về nội dung; gây phiền toái và gián đoạn tuyển dụng cho doanh nghiệp.
- *Lựa chọn 2:* Cân bằng giữa bảo mật và trải nghiệm; logic kiểm tra phức tạp hơn.
- *Lựa chọn 3:* Trải nghiệm mượt mà; tiềm ẩn nguy cơ nội dung độc hại.

### Đề xuất của Senior Architect:
Áp dụng **Lựa chọn 2**: So sánh `contentHash` (băm của `title`, `description`, `requirements`, `skills`). Nếu `contentHash` thay đổi -> chuyển về `PENDING` và thông báo cho HR. Nếu chỉ sửa thông tin phụ -> giữ nguyên `PUBLISHED`.

### Quyết định cần phê duyệt:
- PO phê duyệt cơ chế chuyển trạng thái khi chỉnh sửa tin tuyển dụng.

---

## 6. STORY POINTS ESTIMATION & TEAM VELOCITY

### Bối cảnh:
Cần ước lượng Story Points để phân bổ khối lượng công việc cho các Sprint và thành viên trong báo cáo Capstone.

### Đề xuất phân bổ:
- ST-22 (Email Verification): 3 SP
- ST-23 (Forgot Password): 3 SP
- ST-24 (Logout All Devices): 1 SP
- ST-25 / TS-11 / AD-11 (Data Deletion): 5 SP
- HR-04 (Auto Close Expired Jobs): 2 SP
- TS-10 (Consumer Idempotency): 3 SP
- ADR-01 (Rate Limit & Observability): 3 SP
- ST-12 (Skill Gap Roadmap): 5 SP
- ST-13 (Mock Interview): 8 SP
- Frontend Student Portal (15 screens): 13 SP
- Frontend Employer Portal (12 screens): 10 SP
- Frontend Admin Panel (11 screens): 8 SP

### Quyết định cần phê duyệt:
- Thống nhất bảng Story Points với Scrum Master / Product Owner.

---

## 7. CÁC THAM SỐ VẬN HÀNH (P-XX PARAMETERS)

### Bối cảnh:
Cần cố định các hằng số cấu hình hệ thống:
1. **P-01 (Kích thước CV tối đa):** Đã chốt 10 MB (nâng từ 5 MB ngày 26/11/2026).
2. **P-02 (Thời hạn Access Token / Refresh Token):** Access Token: 15 phút; Refresh Token: 7 ngày.
3. **P-03 (Thời hạn Email Token):** Xác thực email: link 24 giờ, mã OTP 15 phút (tối đa 5 lần nhập sai); Quên mật khẩu: link 1 giờ, tối đa 1 mail/phút mỗi tài khoản (`auth.service.ts`: `EMAIL_TOKEN_TTL_MS`, `RESET_TOKEN_TTL_MS`, `CODE_TTL_MS`).
4. **P-04 (Match Score Cache TTL):** 24 giờ trong Redis. Bị xóa (invalidated) ngay khi CV hoặc JD cập nhật.
5. **P-05 (Rate Limiting HTTP):** Công khai: 100 requests/phút/IP; Auth (Login/Register/Forgot): 10 requests/phút/IP.
6. **P-06 (OKF Timeout):** 5 giây. Nếu quá 5 giây mà OKF không phản hồi -> trả về trạng thái `FAILED`.

### Quyết định cần phê duyệt:
- Xác nhận các tham số vận hành trên để cấu hình biến môi trường production.

---

## 8. PRODUCTION MYSQL HOSTING VÀ TÀI NGUYÊN TRIỂN KHAI

### Bối cảnh:
Triển khai hệ thống cho demo bảo vệ và môi trường Production.

### Các lựa chọn:
- **Lựa chọn A (Self-hosted Docker Compose trên VPS):** Sử dụng 01 máy chủ ảo VPS (Ubuntu 22.04 / 24.04, 4 vCPU, 8GB RAM) chạy Docker Compose toàn bộ stack.
- **Lựa chọn B (Managed Database):** MySQL chạy trên AWS RDS / Google Cloud SQL; Services chạy trên VPS / EC2.
- **Lựa chọn C (Local Machine Demo):** Chạy trực tiếp trên laptop của nhóm qua Docker Compose kết hợp Cloudflare Tunnel hoặc Ngrok nếu cần kết nối bên ngoài.

### Đề xuất của Senior Architect:
Giai đoạn hiện tại ưu tiên **Lựa chọn C (Docker Compose local)** ổn định, sẵn sàng cấu hình script deploy cho **Lựa chọn A (VPS Docker Compose)** khi trường cấp tài nguyên hoặc nhóm thuê VPS.

### Quyết định cần phê duyệt:
- Hình thức triển khai nghiệm thu cuối cùng của đồ án.


---

## 9. TÊN ROLE NHÀ TUYỂN DỤNG: `BUSINESS` (code) vs `EMPLOYER` (User Story v1.1)

### Bối cảnh:
Code (`RoleCode.BUSINESS`) và tài liệu User Story v1.1 (`EMPLOYER`, membership `OWNER`/`RECRUITER`) dùng tên khác nhau.

### Các lựa chọn:
- **A:** Giữ `BUSINESS` trong DB/API, chỉ đổi nhãn UI thành "Nhà tuyển dụng".
- **B:** Đổi sang `EMPLOYER` bằng migration (đổi giá trị bảng `roles`, enum, guard) trong Phase 1.2, đồng thời thêm bảng membership công ty.

### Đề xuất:
B nếu làm cùng lúc migration MySQL (Phase 1.2) để không phải đổi 2 lần.

---

## 10. NHÀ CUNG CẤP GỬI EMAIL (ST-22, ST-23)

### Bối cảnh:
Xác thực email đã có (`POST /auth/verify-email`), nhưng chưa chọn dịch vụ gửi mail. `MailService` (`backend/core/src/infrastructure/mail/mail.service.ts`) hiện chỉ có transport `log`: môi trường dev ghi email (kèm link) ra log server; production không gửi gì và log cảnh báo.

### Các lựa chọn:
- **A — SMTP (Gmail App Password / Mailtrap cho dev)** qua thư viện `nodemailer`: đơn giản, miễn phí ở quy mô capstone; cần thêm 1 thư viện (phải được nhóm đồng ý theo AGENTS §4).
- **B — API dịch vụ (Resend / SendGrid / Brevo)** gọi bằng `fetch`: không thêm thư viện, có gói miễn phí, cần API key và tên miền gửi.

### Đề xuất:
B (Brevo hoặc Resend) để không thêm dependency; chỉ cần sửa `MailService.send`. Cho tới khi chốt: để `REQUIRE_EMAIL_VERIFICATION=false` để demo không bị chặn đăng nhập.

### Quyết định cần phê duyệt:
- Nhà cung cấp, địa chỉ người gửi, và có bật `REQUIRE_EMAIL_VERIFICATION=true` cho bản demo không.

---

## 11. BE-2: CÁC ĐIỂM CẦN NHÓM XÁC NHẬN (2026-11-05)

1. **Bảng chat Trợ lý AI** (`assistant_conversations`, `assistant_messages` — migration 0005): đã dùng bởi Core `POST /assistant/chat`; hội thoại được giới hạn theo user ID. Nội dung gốc lưu trong MySQL; bản gửi Gemini được che PII và Interactions API nhận `store=false`. Cần chốt thời hạn lưu/xóa lịch sử cho production (Luật 91/2025/QH15).
2. **Từ chối công ty**: hiện tài khoản chủ giữ `PENDING` nên không đăng nhập được để thấy thông báo. Lựa chọn: (a) giữ nguyên + gửi email lý do khi có nhà cung cấp mail (§10); (b) cho đăng nhập để sửa hồ sơ và gửi duyệt lại (cần trạng thái mới). Đề xuất (a).
3. **Logo công ty**: thêm cột `companies.logo_url` (URL công khai). Dữ liệu mẫu dùng ảnh chữ cái sinh từ `ui-avatars.com`. Upload logo lên MinIO (bucket công khai riêng) chưa làm.
4. **Lương**: lưu VND/tháng (số nguyên). Lọc `salaryMin` loại tin không ghi lương ("Thoả thuận") — FE xác nhận đúng ý Figma.
5. **D-1 (§5)** vẫn chưa chốt: sửa tin `PUBLISHED` vẫn giữ `PUBLISHED` + phát `job.updated` như cũ.
