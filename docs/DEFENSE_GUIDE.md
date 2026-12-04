# Hướng dẫn demo và bảo vệ đồ án — Smart Career (SS-CIP)

Cập nhật: 2026-11-28. Số liệu trong file này là số đo thật trên máy dev của nhóm (Docker Desktop, dữ liệu demo), không phải cam kết hiệu năng production. Khi số liệu đổi, cập nhật lại mục 4.

---

## 1. Kiến trúc đang chạy

```mermaid
flowchart LR
  U[Sinh viên / HR / Admin] -->|HTTPS| WEB[Web — Next.js 14]
  WEB -->|REST /api/v1 + JWT| CORE[Core — NestJS 10 + TypeORM]
  CORE --> DB[(MySQL 8.4)]
  CORE --> S3[(MinIO — file CV, private)]
  CORE -->|outbox → relay| MQ[[RabbitMQ — queue + DLQ]]
  MQ --> AI[AI Service — FastAPI]
  CORE -->|HTTP nội bộ: match, gợi ý, mô phỏng| AI
  AI --> DB
  AI --> R[(Redis — cache kết quả match, tóm tắt CV)]
  AI --> S3
  AI --> OKF[[OKF engine — chấm phù hợp dựa trên bằng chứng]]
  AI -. tuỳ chọn, mặc định TẮT với nội dung CV .-> LLM[(Gemini)]
```

- Chỉ Core mở ra ngoài; AI, RabbitMQ, Redis nằm trong mạng nội bộ (ADR-0001, ADR-0003).
- Ghi dữ liệu: Core sở hữu bảng nghiệp vụ; AI chỉ ghi bảng của AI (`cv_skills`, `match_results`, log AI, `parse_status`) và đọc nghiệp vụ qua view `v_ai_*` (ADR-0003).
- Sự kiện qua outbox trong cùng transaction với dữ liệu (ADR-0002): không mất sự kiện khi RabbitMQ tạm chết.

### Luồng tải CV
```mermaid
sequenceDiagram
  participant SV as Sinh viên
  participant C as Core
  participant M as MinIO
  participant Q as RabbitMQ
  participant A as AI
  SV->>C: POST /cvs/:id/versions (file)
  C->>C: kiểm tra loại file thật (chữ ký), dung lượng, DOCX hợp lệ
  C->>M: lưu file (khoá ngẫu nhiên, không theo tên file)
  C->>C: transaction: khoá dòng CV, version_no = MAX+1, outbox cv.uploaded
  C-->>SV: 202 (khoảng 160 ms)
  Q->>A: cv.uploaded
  A->>A: claim UPLOADED→PARSING, đọc chữ (PDF/DOCX/OCR ảnh), tách mục, che PII, kỹ năng theo từ điển
  A->>Q: cv.parsed
  Q->>C: cv.parsed → đồng bộ hồ sơ + thông báo
```

---

## 2. Kịch bản demo (khoảng 15 phút)

Đăng nhập bằng các nút điền nhanh ở `/login` (tài khoản seed của môi trường dev). Trước buổi demo xem mục 6.

### 2.1 Sinh viên (`student@sscip.local`) — 6 phút
| Bước | Trang | Nói gì |
|---|---|---|
| 1 | `/student/cv` | Tải CV (PDF/DOCX/ảnh). Hệ thống trả lời ngay (202), đọc CV ở nền, khoảng 3 giây là xong. |
| 2 | `/student/profile` | Kỹ năng tự lấy từ CV; dải "Dữ liệu do AI đọc / đã xác nhận" + link **Xem lại & sửa**. |
| 3 | `/student/profile/cv-review` | Bên trái: AI đọc được. Bên phải: sửa học vấn/kinh nghiệm/chứng chỉ → **Xác nhận**. Nhấn mạnh: không sửa dữ liệu gốc, điểm phù hợp không đổi theo dữ liệu tự sửa. |
| 4 | `/jobs` → chi tiết 1 tin | Điểm phù hợp + khoảng tin cậy, kỹ năng 3 màu (phù hợp / liên quan / còn thiếu), bằng cấp, **Hợp nguyện vọng** (nơi làm việc, lĩnh vực — tách khỏi điểm), **Bổ sung thông tin cho nhà tuyển dụng** (tự khai, không tính điểm). |
| 5 | `/career` | Career DNA (ngành → lĩnh vực → chuyên môn), Hướng nghề nghiệp (trực tiếp / liên quan / chuyển đổi), Cơ hội kỹ năng (radar theo số tin), **Mô phỏng**: chọn kỹ năng định học → điểm giả định (ví dụ 60 → 67), không lưu gì. |
| 6 | Hồ sơ → Hồ sơ năng lực công khai | Skill Passport: chọn phần chia sẻ, hạn link 7/30/90 ngày, tạo link mới; mở `/p/<link>` ở tab ẩn danh. |

### 2.2 Nhà tuyển dụng (`hr@sscip.local`) — 4 phút
| Bước | Trang | Nói gì |
|---|---|---|
| 1 | `/employer` | Dashboard tin và ứng viên. |
| 2 | `/employer/jobs/new` | Tạo tin 7 bước, kỹ năng và bằng cấp có cấu trúc (để OKF chấm được). |
| 3 | `/employer/applicants` → 1 ứng viên | **Phân tích mức phù hợp**: cùng giải thích với sinh viên; thứ hạng trong tin; phần "Ứng viên tự khai"; **Lịch sử xử lý**; đổi trạng thái, đặt lịch phỏng vấn. |
| 4 | `/employer/ranking` | Xếp hạng theo tin + so sánh tối đa 3 ứng viên. AI chỉ hỗ trợ, không tự loại. |
| 5 | `/employer/company` | Mời đồng nghiệp làm tài khoản HR (tối đa 10); chỉ chủ doanh nghiệp mời/gỡ, gỡ = khoá + đăng xuất ngay. |
| 6 | `/employer/talent` | Tìm ứng viên ẩn danh (chỉ SV cho phép), tên chỉ hiện khi họ nhận lời mời/ứng tuyển. |

### 2.3 Admin (`admin@sscip.local`) — 4 phút
| Bước | Trang | Nói gì |
|---|---|---|
| 1 | `/admin` | Dashboard số liệu thật, việc cần xử lý. |
| 2 | `/admin/users` | Tạo/sửa/khoá/xoá mềm/khôi phục, gửi link đặt lại mật khẩu; không tự khoá chính mình, không khoá admin cuối cùng; khoá xong phiên cũ mất hiệu lực ngay. |
| 3 | `/admin/companies`, `/admin/jobs`, `/admin/moderation` | Yêu cầu bổ sung, tạm ngưng doanh nghiệp (đóng tin, mở lại khôi phục), đóng/mở tin có kiểm tra phiên bản, cờ chất lượng, xuất CSV (chống CSV injection). |
| 4 | `/admin/ai-ops` | Sức khoẻ AI Service, đọc CV (p50/p95), outbox, hàng đợi + DLQ, việc AI nền, LLM, lỗi theo mã; nút **Đọc lại** CV lỗi (ghi audit). |
| 5 | `/admin/audit-logs` | Ai làm gì, khi nào, kết quả; không lưu mật khẩu/token/nội dung CV. |

---

## 3. Điểm kỹ thuật nên nói

1. **OKF chấm dựa trên bằng chứng, không để LLM chấm điểm.** Mỗi yêu cầu có trạng thái (đạt / một phần / cần xác minh / thiếu), điểm là một khoảng (sàn–trần), độ đủ dữ liệu được báo riêng. Mức tự khai chỉ giới hạn trần, chỉ bài đánh giá (`ASSESSED`) mới nâng mức. Kết quả tái lập được (cùng input → cùng output, có cache theo phiên bản CV, nội dung tin, phiên bản OKF, ontology).
2. **Tự khai không bao giờ thành điểm** (`BUSINESS_RULES.md` §2c): dữ liệu CV đã sửa, câu trả lời cho yêu cầu thiếu → chỉ hiển thị với nhãn "tự khai".
3. **Bảo vệ dữ liệu cá nhân:** mặc định không gửi nội dung CV cho LLM (`LLM_ALLOW_CV_CONTENT=false`); khi bật chỉ gửi bản đã che PII; file CV chỉ tải qua link ký 5 phút, mọi lần mở được ghi `cv_access_logs`; xoá CV quá hạn lưu (retention). Căn cứ: Luật BVDLCN 91/2025/QH15, Nghị định 356/2025/NĐ-CP (hiệu lực 01/01/2026); điều khoản Gemini gói miễn phí.
4. **Đồng thời và toàn vẹn:** khoá dòng khi tải nhiều file vào một CV; khoá lạc quan (`row_version`, `updated_at`, `content_hash`) cho sửa người dùng, đóng/mở tin, duyệt tin, xác nhận CV; sửa deadlock do gap lock khi nhiều CV đọc xong cùng lúc.
5. **Phân quyền:** guard theo vai trò + trạng thái tài khoản (cache 5 giây, xoá ngay khi admin thao tác); link công khai chết theo tài khoản bị khoá/xoá; HR chỉ thấy ứng viên của tin mình.
6. **Vận hành:** outbox + DLQ, correlation id, trang Vận hành AI, nhật ký audit, migration có `down` và được chạy thử run → revert → revert → run trên DB tạm trước mỗi lần deploy.

---

## 4. Số liệu kiểm chứng (2026-11-28)

| Hạng mục | Kết quả |
|---|---|
| Unit test Core (jest) | 302/302 (lô s14) |
| Test AI (pytest, các file trong `sscip-admin-m1.cmd`) | 83/83 (lô s14–s16); 3 test cũ của `test_okf_v2.py` được bổ sung dữ liệu ngành — engine không đổi |
| Migration 0033–0037 | run / revert / revert / run trên DB tạm: đạt |
| 8 CV vào cùng 1 CV, đồng thời | 8 × 202 trong 963 ms, version 1..8, không trùng, 8/8 đọc xong (trước khi sửa: 1 nhận, 9 lỗi 500) |
| 8 tài khoản, mỗi người 1 CV, đồng thời | 8 × 202 trong 631 ms, 8/8 đọc xong, không deadlock |
| Đọc CV (tải lên → đọc xong) | p50 3,7 s, p95 14,1 s (82 CV, 7 ngày, trang Vận hành AI) |
| API phổ biến (tuần tự) | p50 dưới 65 ms: danh sách tin, chi tiết tin, hồ sơ, match 1 tin, DNA, radar, hướng nghề |
| `/match/recommended` (gợi ý việc) | p50 1258 → 152 ms; 10 người cùng lúc 4328 → 1398 ms (đọc CV 1 lần/request, tra cache trước khi dựng input OKF, 1 log/request) |
| `/students/me/cv-review` | p50 284 → 21 ms; 10 người cùng lúc 2668 → 98 ms (cache Redis phần tóm tắt CV đã ổn định) |

Nguồn: `E:\Capstone1\_check\admin-m1\*.log`, `E:\Capstone1\_check\cvperf*\`, `E:\Capstone1\_check\perf\api-latency-report.md`, `docs/audit/CONTINUOUS_ARCHITECTURE_RISK_REGISTER.md`.

---

## 5. Câu hỏi hội đồng có thể hỏi

| Câu hỏi | Trả lời ngắn |
|---|---|
| Sao không dùng LLM để chấm điểm phù hợp? | LLM không tái lập và khó giải thích; OKF cho cùng kết quả với cùng input, nêu từng yêu cầu đạt/thiếu, và chỉ dùng bằng chứng. LLM chỉ dùng cho việc phụ (tạo bộ câu đánh giá, kế hoạch học, tóm tắt CV khi được phép). |
| Sinh viên khai gian thì sao? | Tự khai không vào điểm; muốn tăng điểm phải có trong CV hoặc qua bài đánh giá; HR thấy rõ nhãn "tự khai". |
| Điểm 67 nghĩa là gì? | Ước lượng trong một khoảng (ví dụ 37–63 khi thiếu bằng chứng); kèm mức đủ dữ liệu và các yêu cầu bắt buộc chưa đạt. Không phải xác suất được tuyển. |
| Dữ liệu CV có bị gửi ra ngoài không? | Mặc định không. Bật được khi dùng Gemini trả phí, và chỉ gửi bản đã che PII. |
| Nhiều người dùng cùng lúc thì sao? | Đã đo và tối ưu: tải CV đồng thời đúng; gợi ý việc 10 người cùng lúc ~1,4 s (trước 4,3 s). Mở rộng tiếp: thêm tiến trình AI (AI là FastAPI, chạy nhiều worker được), cache kết quả gợi ý. |
| Admin xoá người dùng có mất dữ liệu không? | Xoá mềm: đăng nhập như tài khoản không tồn tại, phiên cũ bị thu hồi, khôi phục được; dữ liệu đơn ứng tuyển giữ cho lịch sử. |

---

## 6. Trước buổi demo

1. Bật Docker Desktop, mở `E:\Capstone1\C1SE_100\Captone1-main\Captone1-main`, chạy `docker compose up -d` (**không** `down -v`).
2. Kiểm tra `http://localhost:3000` và `/admin/ai-ops` (4 thẻ xanh).
3. Tài khoản `student@sscip.local` đã có CV mẫu hư cấu ("Nguyễn Văn Mẫu") và dữ liệu đã xác nhận; muốn demo tải CV, chuẩn bị thêm 1 CV mẫu **không có dữ liệu thật**.
4. Không bật `LLM_ALLOW_CV_CONTENT` khi demo bằng Gemini miễn phí.
5. Sao lưu DB trước buổi demo (`scripts\backup.ps1`).

## 7. Giới hạn hiện tại (nói trước nếu bị hỏi)
- Chưa có nhà cung cấp email: link đặt lại mật khẩu chỉ hiện trong log Core (môi trường dev).
- `down` của migration 0032 không chạy được trên DB đã có CV phân tích (R-M0-04, có từ trước).
- Gợi ý việc làm vẫn chậm hơn các API khác khi nhiều người cùng mở (~1,4 s với 10 người, một tiến trình AI).
- Số liệu thị trường là dữ liệu của nền tảng (có dữ liệu demo), chưa có xu hướng theo thời gian.
