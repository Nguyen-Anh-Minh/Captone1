# Smart Career & Internship Platform (SCIP)

Nền tảng kết nối **sinh viên – nhà tuyển dụng** cho thực tập và việc làm fresher, với điểm phù hợp
**giải thích được** giữa CV và tin tuyển dụng.

Sinh viên tải CV → hệ thống đọc CV (che thông tin cá nhân trước khi gửi AI) và chuẩn hoá kỹ năng → xem việc làm phù hợp,
kỹ năng còn thiếu, lộ trình học → ứng tuyển và theo dõi đơn. Nhà tuyển dụng đăng tin, xếp hạng và sàng lọc ứng viên.
Quản trị viên duyệt doanh nghiệp, kiểm duyệt tin và giám sát hoạt động AI.

> Đồ án tốt nghiệp (Capstone) — nhóm **C1SE.100**.

---

## Mục lục

- [Tính năng chính](#tính-năng-chính)
- [Kiến trúc](#kiến-trúc)
- [Công nghệ](#công-nghệ)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Cấu hình](#cấu-hình)
- [Cách tính điểm phù hợp (OKF)](#cách-tính-điểm-phù-hợp-okf)
- [Bảo mật & quyền riêng tư](#bảo-mật--quyền-riêng-tư)
- [Kiểm thử & CI](#kiểm-thử--ci)
- [Vận hành](#vận-hành)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Tài liệu](#tài-liệu)

---

## Tính năng chính

### Sinh viên
- **CV thông minh** — tải PDF/DOCX hoặc ảnh JPG/PNG (OCR), tối đa 10 MB; màn hình quét CV, kỹ năng tự đồng bộ vào hồ sơ.
  Hoặc tạo hồ sơ theo từng bước nếu chưa có CV.
- **Việc làm phù hợp** — điểm phù hợp theo từng tiêu chí (kỹ năng, kinh nghiệm, học vấn, chứng chỉ, lĩnh vực),
  nhóm kỹ năng *phù hợp / liên quan / còn thiếu*, cảnh báo yêu cầu bắt buộc chưa có bằng chứng.
- **Tìm kiếm** — lọc theo ngành, loại hình, lương, địa điểm; gợi ý từ khoá theo ngữ cảnh và việc làm hợp với CV.
- **Bản đồ nghề nghiệp** — xu hướng kỹ năng theo ngành (từ dữ liệu tin tuyển dụng thật), mô phỏng
  *"nếu học thêm kỹ năng X thì điểm thay đổi thế nào"*.
- **Đánh giá kỹ năng & lộ trình học** — bài đánh giá xác minh mức kỹ năng; lộ trình theo kỹ năng còn thiếu.
- **Ứng tuyển** — theo dõi trạng thái đơn, lịch phỏng vấn, thông báo trong ứng dụng.

### Nhà tuyển dụng
- Đăng/sửa/đóng tin theo từng bước; **phân tích mô tả công việc** để gợi ý kỹ năng cần có (LLM, có dự phòng bằng từ điển kỹ năng).
- Danh sách ứng viên theo tin với điểm phù hợp, xem CV qua liên kết có hạn, đổi trạng thái theo quy trình, đặt lịch phỏng vấn.
- Xếp hạng ứng viên và tìm kiếm hồ sơ công khai (chỉ sinh viên đồng ý hiển thị).

### Quản trị viên
- Duyệt doanh nghiệp, kiểm duyệt tin tuyển dụng, quản lý tài khoản.
- Nhật ký kiểm toán, quản lý ngân hàng câu hỏi đánh giá, theo dõi mô hình AI và lượt gọi AI.

### Tài khoản
- Đăng ký bằng email thật, **xác minh bằng mã OTP 6 số** gửi qua Gmail SMTP; quên mật khẩu bằng mã OTP.
- **Đăng nhập với Google** (tuỳ chọn, cấu hình bằng `GOOGLE_CLIENT_ID`).

---

## Kiến trúc

```mermaid
flowchart LR
  U[Trình duyệt] -->|HTTPS| W[Web<br/>Next.js 14]
  W -->|REST /api/v1| C[Core API<br/>NestJS 10]
  C --> DB[(MySQL 8.4)]
  C --> S3[(MinIO / S3<br/>file CV riêng tư)]
  C --> R[(Redis)]
  C -->|outbox → RabbitMQ| MQ{{RabbitMQ}}
  MQ --> AI[AI Service<br/>FastAPI]
  AI -->|REST nội bộ| C
  AI --> OKF[OKF engine<br/>chấm điểm xác định]
  AI --> OL[Ollama cục bộ<br/>che PII]
  AI --> LLM[Gemini<br/>chỉ nhận văn bản đã che]
```

- **Modular monolith** ở Core: mỗi module sở hữu dữ liệu của mình; Core là nơi duy nhất thay đổi schema (migrations).
- **Xử lý bất đồng bộ tin cậy**: nghiệp vụ và sự kiện được ghi trong cùng transaction (`outbox_events`), relay đẩy sang
  RabbitMQ (ví dụ `cv.uploaded` → AI đọc CV → `cv.parsed` → Core đồng bộ hồ sơ và gửi thông báo).
- **AI Service không mở ra ngoài**: chỉ Core gọi được (`INTERNAL_SERVICE_TOKEN`).

Chi tiết: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), các quyết định kiến trúc trong [`docs/adr/`](docs/adr/).

---

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Web | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, TanStack Query 5 |
| Core API | NestJS 10, TypeORM, MySQL 8.4, Redis (giới hạn tần suất), RabbitMQ (outbox), MinIO/S3, Nodemailer |
| AI Service | Python 3.11, FastAPI, Pydantic 2, OKF (module chấm điểm của nhóm), Ollama (che PII), Gemini |
| Hạ tầng | Docker Compose, GitHub Actions |

---

## Bắt đầu nhanh

Yêu cầu: **Docker Desktop**.

```bash
git clone https://github.com/Nguyen-Anh-Minh/Captone1.git
cd Captone1
cp .env.example .env        # PowerShell: Copy-Item .env.example .env — rồi đổi các secret
docker compose up -d --build
```

Hướng dẫn cài đặt đầy đủ từng bước: [`readme.txt`](readme.txt).

Core tự chạy 45 migrations khi khởi động. Bảng việc làm có **5.000 tin tuyển dụng thật** từ bộ dữ liệu công khai
VietJobs 2025 (giấy phép MIT), mỗi tin có liên kết tới bản ghi gốc; xu hướng kỹ năng dùng 1.550 tin CNTT của TopCV
(CC BY 4.0). Không có tin nào do nhóm hay AI viết: xem [`backend/core/data/README.md`](backend/core/data/README.md).
Tin của bộ dữ liệu chỉ để xem và so khớp; ứng viên ứng tuyển vào tin do nhà tuyển dụng đăng trên SCIP.
Với `NODE_ENV=development`, hệ thống tạo thêm các tài khoản thử nghiệm dưới đây (doanh nghiệp của chúng là giả định).

| Dịch vụ | Địa chỉ |
|---|---|
| Web | http://localhost:3000 |
| Core API | http://localhost:3001/api/v1 (health: `/api/v1/health`) |
| RabbitMQ UI | http://localhost:15672 |
| MinIO console | http://localhost:9001 |
| AI Service | chỉ trong mạng Docker (`http://ai:8000`) |

### Tài khoản thử nghiệm (chỉ môi trường development)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Quản trị viên | `admin@sscip.local` | `Admin@12345` |
| Sinh viên | `student@sscip.local` | `Student@12345` |
| Nhà tuyển dụng | `hr@sscip.local` (và `hr2`…`hr5`) | `Business@12345` |
| Nhà tuyển dụng chờ duyệt | `hr-pending@sscip.local` | `Business@12345` |

Đặt `NODE_ENV=production` để không tạo các tài khoản thử nghiệm.

---

## Cấu hình

Toàn bộ biến có mô tả trong [`.env.example`](.env.example). Các nhóm chính:

| Nhóm | Biến | Ghi chú |
|---|---|---|
| Bảo mật | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_TOKEN` | Bắt buộc đổi khi triển khai |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Gmail + App Password. Để trống: mã OTP ghi ra log Core (ngoài production) |
| Xác minh email | `REQUIRE_EMAIL_VERIFICATION` | Mặc định bật; `false` chỉ dùng cho dev/e2e |
| Google | `GOOGLE_CLIENT_ID` | OAuth Client loại *Web application*, origin `http://localhost:3000`. Để trống = ẩn nút Google |
| AI | `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODELS`, `LLM_ALLOW_CV_CONTENT` | Không có khoá: ứng dụng vẫn chạy, các tính năng LLM báo chưa cấu hình |
| Che PII | `PII_OLLAMA_ENABLED`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Ollama chạy trên máy chủ, che tên/địa chỉ trước khi gọi LLM |
| Matching | `OKF_MODE` (`python` mặc định, `stub`, `http`) | `stub` chỉ để so sánh, gắn nhãn `STUB-NOT-OKF` |
| Dữ liệu | `CV_RETENTION_DAYS`, `CV_ORPHAN_CLEANUP` | Thời hạn giữ file CV đã xoá, dọn file mồ côi hằng đêm |

> **Không commit `.env`** (đã có trong `.gitignore`).

---

## Cách tính điểm phù hợp (OKF)

OKF (*Ontology-based Knowledge Framework*) là module chấm điểm do nhóm xây dựng (`backend/ai/okf/engine.py`).
**Xác định và giải thích được**: không dùng LLM để tạo điểm; cùng một CV và một tin luôn cho cùng kết quả.

| Tiêu chí | Trọng số cơ sở |
|---|---|
| Kỹ năng | 40% |
| Kinh nghiệm liên quan | 25% |
| Học vấn | 15% |
| Chứng chỉ / giấy phép | 10% |
| Lĩnh vực chuyên môn | 10% |

- Tiêu chí tin tuyển dụng không yêu cầu được loại khỏi mẫu số, trọng số còn lại chia lại theo tỷ lệ.
- Kỹ năng *bắt buộc* trọng số 1, *ưu tiên* trọng số 0,4. Kỹ năng có trong CV chứng minh sự hiện diện;
  mức kỹ năng chỉ được xác nhận qua bài đánh giá. Kỹ năng liên quan (ví dụ Next.js ⇒ React) được tính một phần
  qua bản đồ kỹ năng.
- Mỗi điểm đi kèm **khoảng [thấp, cao]** và độ phủ bằng chứng; yêu cầu bắt buộc chưa có bằng chứng được báo riêng,
  không bị che bởi điểm cao.
- Kỹ năng thiếu làm **giảm điểm** (tính 0 trong tiêu chí Kỹ năng) và được liệt kê riêng. Từ okf-2.3.0, tiêu chí mà CV
  không có dữ liệu cũng tính 0 trong điểm; khoảng điểm vẫn cho thấy mức có thể đạt nếu bổ sung.
- Điểm cộng tối đa 10 điểm cho dự án dùng kỹ năng của tin, kinh nghiệm/thực tập, chứng chỉ được công nhận.

Phương pháp: [`docs/evaluation/SCORING_METHODOLOGY.md`](docs/evaluation/SCORING_METHODOLOGY.md). Đo trên 700 tin thật
([`docs/evaluation/MATCHING_BENCHMARK.md`](docs/evaluation/MATCHING_BENCHMARK.md)): P@5 0,196, xếp ngẫu nhiên 0,071, so khớp
kỹ năng đơn giản 0,218. Đây là so sánh thứ hạng, **chưa phải độ chính xác** được chuyên gia tuyển dụng kiểm chứng.

---

## Bảo mật & quyền riêng tư

- **Che thông tin cá nhân trước khi gửi AI**: email, SĐT, CCCD, ngày sinh bằng quy tắc; tên và địa chỉ bằng Ollama cục bộ.
  Chỉ văn bản đã che mới được gửi cho LLM; có thể tắt hẳn bằng `LLM_ALLOW_CV_CONTENT=false`.
- **File CV riêng tư** trên MinIO/S3, chỉ mở qua liên kết ký có hạn 5 phút; mọi lượt xem CV được ghi nhật ký.
- **Phiên đăng nhập**: access token ngắn hạn; refresh token trong cookie `httpOnly`, `SameSite=Strict`,
  phát hiện token bị dùng lại.
- **Chống lạm dụng**: giới hạn tần suất đăng nhập, gửi mail, đăng ký, tải CV (bộ đếm dùng chung qua Redis);
  chính sách mật khẩu; đăng ký không làm lộ email đã tồn tại.
- **Đồng ý xử lý dữ liệu** trước khi AI đọc CV; dọn file CV mồ côi và hết hạn lưu giữ.

---

## Kiểm thử & CI

```bash
# Core API
cd backend/core && npm ci
npm run lint && npm test && npm run build
npm run test:e2e                     # cần MySQL (DATABASE_URL)

# Web
cd frontend && npm ci
npm run lint && npm test && npm run build

# AI Service
cd backend/ai && pip install -r requirements.txt
pytest
```

GitHub Actions chạy lint, test và build cho từng service; chạy migration **up → down → up** trên MySQL 8.4,
smoke test khởi động Core và integration test của AI Service.

---

## Vận hành

**Cập nhật sau khi kéo code mới**

```bash
docker compose up -d --build core ai web
```

**Sao lưu và khôi phục** (Windows PowerShell)

```powershell
.\scripts\backup.ps1                                   # backups\<thời điểm>\db.sql + file CV
.\scripts\restore.ps1 -From backups\20261124-210000    # ghi đè dữ liệu hiện tại, có hỏi xác nhận
```

> ⚠️ **Không chạy `docker compose down -v`** — lệnh này xoá volume MySQL/MinIO (toàn bộ tài khoản và CV).
> Mọi thay đổi schema đi qua migration mới trong `backend/core/src/migrations`, luôn có `down`.

### Mã hoá file CV (tuỳ chọn)

File CV trên MinIO mặc định không mã hoá khi lưu. Để bật:
1. Trong `docker-compose.yml`, mục `minio.environment`, thêm `MINIO_KMS_SECRET_KEY: "sscip-key:<base64 của 32 byte ngẫu nhiên>"`
   (tạo bằng `openssl rand -base64 32`).
2. Đặt `S3_SERVER_SIDE_ENCRYPTION=AES256` trong `.env`.
3. Chạy `docker compose up -d minio core`.

Giữ nguyên khoá sau khi đã có file được mã hoá; đổi hoặc mất khoá thì không đọc lại được các file đó.
Triển khai trên AWS S3 chỉ cần bước 2.

---

## Cấu trúc thư mục

```
frontend/            Web (Next.js) — 3 cổng: sinh viên, nhà tuyển dụng, quản trị viên
backend/
  core/              Core API (NestJS) — nghiệp vụ, phân quyền, migrations
    data/            Tin tuyển dụng thật (VietJobs, TopCV) và nguồn
  ai/                AI Service (FastAPI) — đọc CV, che PII, OKF, LLM
    okf/             Module chấm điểm OKF + công cụ đánh giá
docs/                Tài liệu kỹ thuật, ADR, đánh giá
postman/             Bộ API collection (Core v1 + AI nội bộ)
scripts/             Sao lưu/khôi phục, kịch bản e2e
.github/workflows/   CI
docker-compose.yml   Toàn bộ hệ thống
```

---

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Ranh giới module, hướng phụ thuộc |
| [`docs/FEATURE_MAP.md`](docs/FEATURE_MAP.md) | Route ↔ API ↔ module |
| [`docs/BUSINESS_RULES.md`](docs/BUSINESS_RULES.md) | Trạng thái CV / tin / đơn / doanh nghiệp, phân quyền |
| [`docs/DATABASE_CONVENTIONS.md`](docs/DATABASE_CONVENTIONS.md) | Quy ước CSDL và migration |
| [`docs/CV_PIPELINE_PLAN.md`](docs/CV_PIPELINE_PLAN.md) | Xử lý CV chạy nền, bảo vệ dữ liệu ứng viên |
| [`docs/evaluation/`](docs/evaluation/) | Phương pháp chấm điểm, benchmark, hiệu năng |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Hệ thống thiết kế giao diện |
| [`docs/CODE_CONVENTIONS.md`](docs/CODE_CONVENTIONS.md), [`docs/TESTING_AND_QUALITY.md`](docs/TESTING_AND_QUALITY.md) | Quy ước code và kiểm thử |
| [`docs/adr/`](docs/adr/) | Quyết định kiến trúc |

---

## Sử dụng AI trong quá trình phát triển

Nhóm dùng Claude Code (Claude Opus / Sonnet) để hỗ trợ viết mã, kiểm thử và tài liệu; các commit có AI hỗ trợ ghi
`Co-Authored-By: Claude`. Thành viên phụ trách chịu trách nhiệm về phần của mình; mọi thay đổi đi qua build, test và pull request.
