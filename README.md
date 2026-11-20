# Smart Career & Internship Platform

Nền tảng giúp sinh viên tìm thực tập/fresher:
tải CV → AI đọc CV và chuẩn hoá kỹ năng → đánh giá kỹ năng → lộ trình học → tìm việc theo Match Score → ứng tuyển → phỏng vấn.
Nhà tuyển dụng đăng tin và sàng lọc ứng viên; Admin duyệt công ty, kiểm duyệt tin và xem thống kê.

## Kiến trúc

```
frontend/            Next.js 14 (App Router) + Tailwind + React Query — 3 portal trong 1 app
backend/
  core/              NestJS 10 + TypeORM + MySQL 8.4 — modular monolith, sở hữu schema (migrations)
  ai/                Python 3.11 FastAPI — đọc CV, chuẩn hoá kỹ năng, matching (OKF Adapter), Gemini
docs/                Tài liệu kỹ thuật (xem bảng cuối README)
docker-compose.yml   MySQL, Redis, RabbitMQ, MinIO (S3), core, ai, web (+ OpenSearch, profile "search")
.github/workflows/   CI: lint/test/build từng service + migration up/down/up trên MySQL 8.4
```

Luồng bất đồng bộ: Core ghi nghiệp vụ + sự kiện vào `outbox_events` trong cùng transaction → relay → RabbitMQ → AI Service
(ví dụ `cv.uploaded` → AI parse → `cv.parsed` → Core đồng bộ hồ sơ và gửi thông báo).
File CV lưu riêng tư trên MinIO, chỉ mở qua signed URL 5 phút.

## Chạy local bằng Docker

Yêu cầu: Docker Desktop.

```bash
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env — rồi đổi các secret
docker compose up -d --build
```

Core tự chạy migrations khi khởi động (`migrationsRun: true`). Với `NODE_ENV=development` (mặc định trong compose),
migration `0006` nạp dữ liệu mẫu: 5 công ty đã duyệt + 1 chờ duyệt, khoảng 20 tin đang mở.

| Dịch vụ | Địa chỉ |
|---|---|
| Web | http://localhost:3000 |
| Core API | http://localhost:3001/api/v1 (health: `/api/v1/health`) |
| RabbitMQ UI | http://localhost:15672 (guest / guest) |
| MinIO console | http://localhost:9001 |
| MySQL | localhost:3306 |
| AI Service | chỉ trong mạng Docker (`http://ai:8000`), không mở ra ngoài |

### Tài khoản mẫu (chỉ môi trường dev — đổi trước khi triển khai)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | `admin@sscip.local` | `Admin@12345` |
| Sinh viên | `student@sscip.local` | `Student@12345` |
| Nhà tuyển dụng | `hr@sscip.local` (và `hr2`…`hr5`) | `Business@12345` |
| Nhà tuyển dụng chờ duyệt | `hr-pending@sscip.local` | `Business@12345` |

### Bật tính năng AI (Gemini)

Trong `.env`:

```
LLM_PROVIDER=gemini
LLM_API_KEY=<khoá Gemini của bạn>
LLM_MODEL=gemini-3.5-flash-lite
LLM_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.6-flash,gemini-2.5-flash
```

Khi model chính quá tải (503) hoặc hết hạn mức (429), AI Service thử lại rồi chuyển sang model dự phòng.
Không có khoá thì ứng dụng vẫn chạy; Trợ lý AI, bộ câu đánh giá do AI soạn, kế hoạch học và tóm tắt CV sẽ báo lỗi cấu hình.
Mọi việc gọi Gemini có nội dung CV đều chạy nền qua RabbitMQ, người dùng không phải chờ:
- tóm tắt CV trên trang Hồ sơ (hiện bản trích nhanh trước, bản AI tự cập nhật sau);
- bộ câu đánh giá kỹ năng (lần đầu với một kỹ năng: "Đang chuẩn bị…" khoảng 1–3 phút, các lần sau vào bài ngay);
- kế hoạch học.

Gemini lỗi tạm thời (quá tải, hết hạn mức) thì tự thử lại sau 30 giây, 2 phút, 10 phút.

Chỉ bản CV **đã che** thông tin cá nhân được gửi đi. Bản này bỏ phần liên hệ, thông tin cá nhân và người tham chiếu; che email, SĐT, CCCD, địa chỉ, ngày sinh, họ tên. Đặt `LLM_ALLOW_CV_CONTENT=false` để không gửi nội dung CV cho Gemini; nên làm vậy khi dùng gói Gemini miễn phí. Các biến liên quan có trong `.env.example`: `LLM_BACKGROUND_CONCURRENCY`, `ASSESSMENT_PREWARM_LIMIT`, `CV_RETENTION_DAYS`. **Không commit `.env`** (đã có trong `.gitignore`).

### Mã hoá file CV (tuỳ chọn)

File CV trên MinIO mặc định không mã hoá khi lưu. Để bật:
1. Thêm vào `docker-compose.yml`, mục `minio.environment`, dòng `MINIO_KMS_SECRET_KEY: "sscip-key:<chuỗi base64 của 32 byte ngẫu nhiên>"`. Lấy chuỗi bằng `openssl rand -base64 32`.
2. Đặt `S3_SERVER_SIDE_ENCRYPTION=AES256` trong `.env`.
3. Chạy `docker compose up -d minio core`.

Giữ nguyên khoá sau khi đã có file được mã hoá; đổi hoặc mất khoá thì không đọc lại được các file đó. Nếu triển khai trên AWS S3, chỉ cần bước 2.

### Cập nhật sau khi kéo code mới

```bash
docker compose up -d --build core ai     # backend
docker compose up -d --build --no-deps web
```

> ⚠️ **Không chạy `docker compose down -v`**: lệnh này xoá volume MySQL/MinIO, mất toàn bộ tài khoản, CV và dữ liệu đã nhập.
> Thay đổi schema luôn đi qua migration mới trong `backend/core/src/migrations`.

Lỗi `lookup registry-1.docker.io: no such host` khi build là lỗi mạng/DNS của máy, không phải lỗi code:
kiểm tra mạng, khởi động lại Docker Desktop, hoặc thử `DOCKER_BUILDKIT=0` (PowerShell: `$env:DOCKER_BUILDKIT=0`).

## Chức năng theo portal

**Sinh viên**

| Route | Chức năng |
|---|---|
| `/` | Trang chủ: tìm kiếm, top ngành nghề, nhà tuyển dụng nổi bật (dữ liệu thật từ `/home/summary`) |
| `/jobs`, `/jobs/[id]` | Tìm việc (lọc, sắp xếp, phân trang ở server), chi tiết việc, Match Score, kỹ năng còn thiếu, lưu việc, ứng tuyển |
| `/student/cv` | Tải CV (PDF/DOCX ≤ 5 MB, cần đồng ý xử lý dữ liệu), theo dõi trạng thái parse, tải lại bằng link 5 phút |
| `/student/profile` | Hồ sơ tự đồng bộ từ CV: dự án, kinh nghiệm, học vấn, thành tích, chứng chỉ; kỹ năng và mức đã đánh giá |
| `/assessments` | Đánh giá kỹ năng: mọi kỹ năng trong CV đều làm bài được (C# có bộ câu sẵn; kỹ năng khác dùng bộ câu AI soạn, đã lọc chéo) |
| `/roadmap` | Lộ trình học: Cần đánh giá / Cần học / Đã đạt, tiến độ học, kế hoạch học do AI soạn |
| `/applications` | Đơn ứng tuyển: lọc theo trạng thái, tiến trình, rút đơn, lịch phỏng vấn |
| `/assistant` | Trợ lý AI (Gemini) đọc CV hiện tại và gợi ý việc phù hợp; lưu lịch sử hội thoại |

**Nhà tuyển dụng** — `/employer` (tin tuyển dụng: đăng/sửa/đóng tin, số đơn mỗi tin), `/employer/applicants`
(ứng viên theo tin, Match Score, xem CV, đổi trạng thái theo state machine, đặt/huỷ phỏng vấn), `/employer/company`.

**Admin** — `/admin` (thống kê), `/admin/users`, `/admin/companies` (duyệt công ty), `/admin/moderation` (duyệt tin).

## Phát triển & kiểm tra

```bash
# Core
cd backend/core && npm ci
npm run lint && npm test && npm run build
npm run test:e2e                 # cần MySQL (DATABASE_URL)

# Web
cd frontend && npm ci
npm run lint && npm run build

# AI
cd backend/ai && pip install -r requirements.txt
pytest
```

CI (GitHub Actions) chạy các bước trên cho từng service, và trên MySQL 8.4 chạy migration up → down → up,
smoke test khởi động Core, integration test repository của AI.

## OKF (module matching)

Mọi truy cập OKF đi qua `backend/ai/app/adapters/okf/adapter.py`; hợp đồng giả định ở `contract.py` **[CHỜ XÁC NHẬN]**.

| `OKF_MODE` | Ý nghĩa |
|---|---|
| `stub` (mặc định) | Bản giả cho dev, kết quả gắn nhãn `STUB-NOT-OKF` — **không phải OKF thật** |
| `http` | POST dữ liệu vào `OKF_URL` |
| `python` | Import OKF như package: `OKF_PYTHON_ENTRY=package.module:function` |

## Tài liệu

| File | Nội dung |
|---|---|
| `AGENTS.md` | Luật làm việc, stack cố định, quy tắc nghiệp vụ bất biến |
| `docs/PROJECT_MEMO.md` | Tiến độ, việc tiếp theo, nhật ký thay đổi |
| `docs/ARCHITECTURE.md` | Ranh giới module, hướng phụ thuộc |
| `docs/FEATURE_MAP.md` | Route ↔ API ↔ module |
| `docs/BUSINESS_RULES.md` | Trạng thái CV / Job / Application / Company, phân quyền |
| `docs/DATABASE_CONVENTIONS.md` | Quy ước DB và migration |
| `docs/DESIGN_SYSTEM.md` | Màu, font, kích thước giao diện |
| `docs/CODE_CONVENTIONS.md`, `docs/TESTING_AND_QUALITY.md` | Quy ước code, kiểm thử |
| `docs/OPEN_DECISIONS.md` | Câu hỏi còn mở |
| `docs/CV_PIPELINE_PLAN.md` | Xử lý CV chạy nền, bảo vệ dữ liệu ứng viên |
| `PHAN_CONG.md` | Phân công công việc trong nhóm |

## Phân công (Team Plan)

| Phần | Phụ trách |
|---|---|
| Auth, bookmark, chi tiết việc | Minh |
| Tải CV / pipeline, thông báo | Vinh |
| Hồ sơ, kỹ năng, matching / skill gap | Thi |
| Tìm việc, ứng viên (HR), đồng bộ tìm kiếm | Hiệp |
| Đơn ứng tuyển, kiểm duyệt admin, AI logs | Nguyên |
