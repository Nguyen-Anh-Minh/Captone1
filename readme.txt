SMART CAREER & INTERNSHIP PLATFORM (SCIP)
Hệ thống phân tích CV và hỗ trợ nghề nghiệp bằng AI
Nhóm C1SE.100 - Capstone Project 1 (CMU-SE 450) - GVHD: ThS. Nguyễn Mạnh Đức
Mã nguồn: https://github.com/Nguyen-Anh-Minh/Captone1

Thành viên: Nguyễn Anh Minh (trưởng nhóm), Phạm Khánh Hiệp, Tô Chính Nguyên, Nguyễn Uy Vinh, Nguyễn Ngân Thi


1. YÊU CẦU
----------------------------------------------------------------
- Windows 10/11, macOS hoặc Linux; RAM từ 8 GB; trống khoảng 10 GB ổ đĩa.
- Docker Desktop (đã bật, có Docker Compose v2). Không cần cài MySQL, Node.js hay Python.
- Có Internet ở lần chạy đầu để tải image và thư viện.
- Các cổng còn trống: 3000, 3001, 3306, 5672, 6379, 9000, 9001, 15672.
- Không bắt buộc: Ollama (che tên, địa chỉ trước khi gọi AI ngoài), khóa Google Gemini, Gmail App Password.


2. CÀI ĐẶT VÀ CHẠY
----------------------------------------------------------------
Bước 1. Lấy mã nguồn: giải nén file .rar, hoặc
        git clone https://github.com/Nguyen-Anh-Minh/Captone1.git
        Mở PowerShell / Terminal trong thư mục có file docker-compose.yml.

Bước 2. Tạo file cấu hình .env từ file mẫu:
        Windows PowerShell :  Copy-Item .env.example .env
        macOS / Linux      :  cp .env.example .env
        Có thể chạy thử ngay với giá trị mẫu. Khi triển khai thật phải đổi các khóa ở mục 3.

Bước 3. Build và khởi động toàn bộ hệ thống (lần đầu có thể mất nhiều phút):
        docker compose up -d --build

Bước 4. Kiểm tra: docker compose ps
        Bảy container phải chạy: web, core, ai, mysql, redis, rabbitmq, minio.
        Core tự tạo cơ sở dữ liệu (45 migration, 63 bảng) và nạp 5.000 tin tuyển dụng thật.

Bước 5. Mở trình duyệt: http://localhost:3000

Địa chỉ khác:
        Core API (kiểm tra sống)  http://localhost:3001/api/v1/health
        RabbitMQ                  http://localhost:15672   (guest / guest)
        MinIO                     http://localhost:9001    (minio / minio12345)

Tài khoản thử nghiệm (chỉ có khi NODE_ENV=development, là giá trị mặc định):
        Quản trị viên     admin@sscip.local      Admin@12345
        Ứng viên          student@sscip.local    Student@12345
        Nhà tuyển dụng    hr@sscip.local         Business@12345


3. CẤU HÌNH (file .env)
----------------------------------------------------------------
Bắt buộc đổi khi triển khai thật:
        JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, INTERNAL_SERVICE_TOKEN
        MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD, RABBITMQ_USER, RABBITMQ_PASS, S3_ACCESS_KEY, S3_SECRET_KEY
        NODE_ENV=production   (không tạo tài khoản thử nghiệm)

Gửi email thật (mã xác minh, đặt lại mật khẩu):
        SMTP_USER, SMTP_PASS, MAIL_FROM   dùng Gmail và App Password.
        Để trống: mã 6 số được ghi trong log, xem bằng  docker compose logs core

Đăng nhập với Google (tùy chọn):
        GOOGLE_CLIENT_ID      để trống thì nút Google được ẩn.

Trợ lý AI, lộ trình học, câu hỏi đánh giá (tùy chọn):
        LLM_API_KEY           khóa Google Gemini. Để trống: hệ thống vẫn chạy, các phần này báo chưa cấu hình.
        Cần Ollama trên máy chủ để che tên và địa chỉ trước khi gọi Gemini:
              ollama pull qwen2.5:1.5b
        Không có Ollama: lệnh gọi Gemini bị từ chối, không gửi dữ liệu chưa che.
        LLM_ALLOW_CV_CONTENT=false (mặc định): không gửi nội dung CV ra ngoài, kể cả bản đã che.

Đọc CV và chấm điểm phù hợp chạy trong máy, không cần khóa AI nào.


4. DÙNG THỬ NHANH
----------------------------------------------------------------
1) Đăng nhập ứng viên, vào Hồ sơ & CV, đồng ý xử lý dữ liệu và tải lên một CV (PDF, DOCX, JPG, PNG, tối đa 10 MB).
2) Vào Việc làm, mở một tin để xem điểm phù hợp, kỹ năng khớp, kỹ năng thiếu.
   Tin từ bộ dữ liệu công khai chỉ để xem và so khớp, không ứng tuyển qua SCIP.
3) Đăng nhập nhà tuyển dụng, tạo một tin. Đăng nhập quản trị viên để duyệt tin đó.
4) Ứng viên ứng tuyển vào tin vừa duyệt; nhà tuyển dụng xem xếp hạng, đổi trạng thái, mời phỏng vấn.


5. LỆNH VẬN HÀNH
----------------------------------------------------------------
Dừng                      docker compose stop
Chạy lại                  docker compose up -d
Cập nhật sau khi đổi mã   docker compose up -d --build core ai web
Xem log                   docker compose logs -f core      (hoặc ai, web)
Sao lưu / khôi phục       .\scripts\backup.ps1   /   .\scripts\restore.ps1 -From backups\<thời điểm>

CẢNH BÁO: "docker compose down -v" xóa toàn bộ cơ sở dữ liệu và file CV.
CẢNH BÁO: nâng cấp từ bản trước ngày 26/12/2026 sẽ xóa các tin mẫu cũ cùng đơn ứng tuyển của chúng. Hãy sao lưu trước.


6. CHẠY KIỂM THỬ (cần Node.js 20 và Python 3.11)
----------------------------------------------------------------
Core        cd backend/core   npm ci   npm run lint   npm test   npm run build
Web         cd frontend       npm ci   npm run lint   npm test   npm run build
AI Service  cd backend/ai     pip install -r requirements.txt    python -m pytest -q
Toàn luồng  đặt REQUIRE_EMAIL_VERIFICATION=false trong .env, chạy lại core, rồi
            node scripts/e2e/career-intelligence-smoke.mjs
            node scripts/e2e/rbac-scan.mjs        (quét phân quyền toàn bộ endpoint)


7. LỖI THƯỜNG GẶP
----------------------------------------------------------------
- "port is already allocated": có chương trình khác dùng cổng ở mục 1. Tắt chương trình đó rồi chạy lại.
- Web chưa mở được ngay: Core đang tạo cơ sở dữ liệu. Đợi khoảng 1 phút, xem  docker compose logs core
- Tải lại trang bị đăng xuất khi mở bằng http qua IP mạng nội bộ: đặt AUTH_COOKIE_SECURE=false trong .env rồi chạy lại core.
- Không nhận được email: chưa cấu hình SMTP, lấy mã trong log Core.


8. CẤU TRÚC MÃ NGUỒN
----------------------------------------------------------------
frontend/            Giao diện web (Next.js 14, React 18, TypeScript)
backend/core/        API nghiệp vụ (NestJS 10, TypeORM, MySQL 8.4), migration, dữ liệu tin tuyển dụng thật
backend/ai/          Dịch vụ AI (Python 3.11, FastAPI): đọc CV, che dữ liệu cá nhân, chấm điểm OKF
docs/                Tài liệu kỹ thuật
postman/             Bộ API để kiểm thử
scripts/             Sao lưu, khôi phục, kiểm thử toàn luồng
docker-compose.yml   Khởi động toàn bộ hệ thống


9. NGUỒN DỮ LIỆU VÀ CÔNG CỤ AI
----------------------------------------------------------------
- 5.000 tin tuyển dụng: VietJobs 2025, giấy phép MIT, https://huggingface.co/datasets/dinhieufam/VietJobs
- 1.550 tin CNTT (thống kê xu hướng): TopCV IT 2026, giấy phép CC BY 4.0, tác giả baocgb trên Kaggle
- Nhóm dùng Claude Code hỗ trợ viết mã, kiểm thử và tài liệu; commit có AI hỗ trợ ghi Co-Authored-By: Claude.
