# AGENTS.md — SSCIP (Smart Student Career & Internship Platform)

> File này là luật làm việc cho AI agent (Claude Code / Codex). Đọc file này TRƯỚC, sau đó đọc `docs/PROJECT_MEMO.md` để biết tiến độ. KHÔNG quét toàn bộ repo.

## 1. Quy trình bắt đầu mỗi phiên (bắt buộc, tiết kiệm token)
1. Đọc `AGENTS.md` (file này) và `docs/PROJECT_MEMO.md` — chỉ 2 file này.
2. Lấy task ở mục **"NEXT TASK"** trong `PROJECT_MEMO.md` (hoặc task user giao trực tiếp).
3. Chỉ đọc thêm đúng tài liệu/thư mục task cần (bảng mục 3).
4. Làm task nhỏ nhất, chạy check, rồi **cập nhật `PROJECT_MEMO.md`** (Progress log + NEXT TASK).
5. Không chạy lại, không làm lại, không refactor những gì đã ghi DONE trong memo.

## 2. Thứ tự nguồn sự thật
1. Yêu cầu hiện tại của user.
2. Code thực tế + TypeORM migrations (`backend/core/src/migrations`) + API contract.
3. `docs/PROJECT_MEMO.md`.
4. `docs/ARCHITECTURE.md`, `docs/BUSINESS_RULES.md`, `docs/FEATURE_MAP.md`.
5. `docs/CODE_CONVENTIONS.md`, `docs/DESIGN_SYSTEM.md`.
6. Tài liệu Word (SSCIP_Architecture v1.2, DatabaseDesign v2.0, UserStory v1.1).
7. Skill/framework chung (skills.sh).

Không tự bịa field, endpoint, role, status, bảng DB. Thiếu thông tin → ghi vào `docs/OPEN_DECISIONS.md` và hỏi.

## 3. Đọc gì cho task nào
| Task | Đọc |
|---|---|
| Tiến độ / stack / phạm vi | `docs/PROJECT_MEMO.md` |
| Ranh giới module, import | `docs/ARCHITECTURE.md` |
| Route, feature thuộc portal nào | `docs/FEATURE_MAP.md` |
| Trạng thái, workflow (CV, Application, Job) | `docs/BUSINESS_RULES.md` |
| UI, màu, badge | `docs/DESIGN_SYSTEM.md` |
| Quy ước code TS/Python | `docs/CODE_CONVENTIONS.md` |
| DB | `docs/DATABASE_CONVENTIONS.md` + migrations |
| Test | `docs/TESTING_AND_QUALITY.md` |

Bỏ qua: `node_modules`, `.next`, `dist`, `__pycache__`, `*.docx`, `*.pdf`, `*.xlsx`, `db/*.sql` cũ (Postgres, legacy).

## 4. Stack cố định (không được đổi khi chưa có ADR)
- **Web** `frontend`: Next.js 14 App Router, React 18, TypeScript strict, Tailwind CSS, TanStack React Query, Recharts. Student Portal + Employer Portal + Admin Panel trong 1 app.
- **Core** `backend/core`: NestJS 10 modular monolith, TypeORM (migrations sở hữu schema), MySQL 8.4, @nestjs/jwt, bcryptjs, class-validator, amqplib (RabbitMQ), AWS SDK S3 (MinIO local).
- **AI** `backend/ai`: Python 3.11 FastAPI, Pydantic v2, aiomysql, aio-pika, redis, boto3, pdfplumber, python-docx, rapidfuzz, httpx; OCR bằng Tesseract (`tesseract-ocr`, `tesseract-ocr-vie`, ADR-0007). LLM chỉ qua `LLM Gateway Adapter`, matching chỉ qua `OKF Adapter`.
- **Infra**: Redis 7, RabbitMQ 3.13 (topic exchange, durable queue, DLQ), Docker Compose, GitHub Actions.
- Không thêm thư viện mới (Zustand, Redux, Prisma, Axios thứ 2, shadcn...) nếu chưa ghi vào memo và được user đồng ý.

## 5. Kiến trúc tóm tắt (chi tiết: `docs/ARCHITECTURE.md`)
### Web — feature-first (Bulletproof React chuyển sang Next.js App Router)
```
frontend/src/
├── app/            # CHỈ routing: (public) (auth) student/ employer/ admin/ — page.tsx mỏng
├── features/<feature>/{api,components,hooks,types,utils}
├── components/{ui,layout,feedback}   # shared generic
├── lib/{api-client.ts,query-client.ts,auth/}   # 1 API client duy nhất
├── hooks/  types/  utils/  config/  styles/
```
Hướng phụ thuộc: `shared (components/lib/hooks/types/utils) → features → app`. Shared không import feature. Feature không import nội bộ feature khác. `page.tsx` chỉ ghép feature.

Luồng dữ liệu: `page.tsx → feature component → feature hook (React Query) → feature api → lib/api-client (fetch + JWT refresh + {code,message}) → Core /api/v1`.

### Core — NestJS modular monolith, mỗi bounded context 1 module
```
backend/core/src/
├── main.ts  app.module.ts
├── config/                 # env validate
├── common/                 # guards, decorators, filters, interceptors, pagination, errors
├── infrastructure/         # database, messaging(outbox+relay), storage(S3), cache(redis), ai-client
├── migrations/
└── modules/<context>/
    ├── <context>.module.ts
    ├── <context>.controller.ts     # HTTP only: DTO in, DTO out
    ├── <context>.service.ts        # use case / business rules
    ├── dto/   entities/            # entity thuộc module sở hữu
    ├── domain/                     # status machine, policy thuần (không Nest/TypeORM) — chỉ khi cần
    └── <context>.service.spec.ts
```
Context: `auth, users, profile, skills, cvs, companies, jobs, applications, match, interviews, competency, assistant, talent, notifications, moderation, admin`. Module khác chỉ dùng **service được export**, không đụng repository của module khác. Sự kiện bất đồng bộ qua **outbox → RabbitMQ**.

**Module lớn tổ chức theo feature (ADR-11, hiện chỉ `competency`)**: thư mục con theo nhóm chức năng (`roadmap/ assessments/ question-bank/ ai-processing/ cv-scope/`) nhưng vẫn **một** `*.module.ts`; `domain/` và `entities/` giữ ở cấp module. Không tạo NestJS module/service triển khai riêng cho từng feature nếu chưa có ADR. File mới đặt vào đúng feature; module khác chỉ import service được export (đường dẫn thật, ví dụ `competency/assessments/assessment.service`). Engine OKF nằm ở `backend/ai/okf/`, được `app/adapters/okf` gọi.

### AI — FastAPI theo lớp
```
backend/ai/app/
├── main.py  config.py
├── api/routes/          # internal HTTP (match)
├── consumers/           # RabbitMQ handlers, idempotent
├── services/            # cv_parser, skill_normalizer, matching, skill_gap
├── adapters/            # okf/, llm_gateway/, storage, cache
├── repositories/        # aiomysql, CHỈ bảng AI sở hữu (ADR-05)
├── schemas/             # Pydantic
└── core/                # pii masking, logging, errors
```

## 6. Quy tắc nghiệp vụ bất biến
- Role trong code: `STUDENT`, `BUSINESS`, `ADMIN` (UserStory v1.1 gọi BUSINESS là `EMPLOYER`, membership `OWNER`/`RECRUITER` — chưa đổi, xem OPEN_DECISIONS §9). Employer `PENDING` cho tới khi Admin duyệt.
- CV: phải có consent trước upload; PDF/DOCX/JPG/PNG ≤ 10 MB (kiểm tra magic bytes); upload trả 202; parse bất đồng bộ (`UPLOADED → PARSING → PARSED | FAILED`).
- File CV private, chỉ qua signed URL 5 phút. Không bao giờ lộ URL bucket.
- Match score cache key = (cv version, job, job revision, model version). Kết quả stub phải gắn nhãn `STUB-NOT-OKF`.
- Application status chỉ đổi qua `status-machine` (không set trực tiếp).
- Dữ liệu cá nhân che PII trước khi gửi LLM (Luật 91/2025/QH15).
- Backend authorization là nguồn chuẩn; ẩn nút ở FE không phải bảo mật.

## 7. Clean code
**Chung**: hàm nhỏ, tên rõ nghĩa; không `any`, không `@ts-ignore`; union/enum cho trạng thái đóng; predicate có tên (`canApply`, `canWithdraw`); không lặp source of truth; không comment thừa; không code chết.
**Web**: Server Component mặc định, `"use client"` chỉ ở lá cần tương tác; không gọi fetch trong component trình bày; query key tập trung trong `features/<f>/api/keys.ts`; mọi màn có loading / empty / error; form validate client + hiển thị lỗi server; không `useEffect` để tính derived state.
**Core**: controller không chứa logic; DTO validate bằng class-validator; lỗi qua exception filter thống nhất `{code,message}`; transaction khi ghi nghiệp vụ + outbox; query viết theo MySQL (không cú pháp Postgres).
**AI**: type hint đầy đủ; Pydantic ở biên; consumer idempotent; không log nội dung CV.

## 8. Kỷ luật thay đổi
Trước khi sửa: xem module đích + phụ thuộc trực tiếp, tìm code có sẵn để tái sử dụng, sửa thay đổi nhỏ nhất mạch lạc.
Không: viết lại app, thêm HTTP client thứ 2, thêm state lib cho 1 feature, đổi schema ngoài migration, refactor ngoài phạm vi task, commit khi user chưa yêu cầu.

**Refactor cấu trúc an toàn** (khi task chỉ là di chuyển/tổ chức lại, không đổi nghiệp vụ):
- Chỉ đổi vị trí file và đường dẫn import/export/test; không sửa thân hàm, chữ ký public, DTO, decorator/guard/role, entity, transaction, error handling, provider/DI, event name/payload, prompt/model AI. Thay đổi nghiệp vụ hợp lệ làm ở task riêng, đúng phạm vi, có test.
- Không chạy migration/seed/restart container có thể tự chạy migration; không `git reset --hard`, `git clean`, stash, force push; không commit/push/merge khi user chưa yêu cầu. Làm trên branch riêng, giữ code chưa commit của user.
- Quy trình: baseline (`lint`, `test`, `build`) → di chuyển từng nhóm nhỏ + `tsc` sau mỗi nhóm → so sánh nội dung file cũ/mới (bỏ qua đường dẫn import) → kiểm tra vòng phụ thuộc → chạy lại toàn bộ check → cập nhật tài liệu. Không dùng `forwardRef`, `any`, `@ts-ignore` để che lỗi. Không sửa/tắt test để PASS.
- Ghi rõ IMPLEMENTED khác VERIFIED; chức năng cần MySQL/Docker thật mà chưa chạy thì ghi NOT VERIFIED.

## 9. Kiểm tra (chạy thật, không tự nhận đã pass)
- Web: `npm run lint` (tsc), `npm run build` trong `frontend`.
- Core: `npm run lint`, `npm test`, `npm run build` trong `backend/core`.
- AI: `pytest` trong `backend/ai`.

## 10. Definition of Done
Đúng module/feature sở hữu · không vi phạm hướng phụ thuộc · không trùng source of truth · đúng business rule · không lộ dữ liệu nhạy cảm · check đã chạy và pass · **`docs/PROJECT_MEMO.md` đã cập nhật** (log + NEXT TASK).
