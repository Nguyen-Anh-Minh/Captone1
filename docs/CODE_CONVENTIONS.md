# CODE_CONVENTIONS.md — SSCIP

## 1. Chung
- Tên rõ nghĩa, không viết tắt khó hiểu. Hàm làm 1 việc, ưu tiên < 40 dòng.
- Không code chết, không comment giải thích "cái gì" — chỉ comment "tại sao" khi không hiển nhiên.
- Không trùng source of truth (status, role, enum, query key, mapping màu).
- Không hard-code secret/URL; đọc từ env qua `config`.
- Không log token, mật khẩu, nội dung CV, PII.

## 2. TypeScript (Web + Core)
- `strict: true`. Cấm `any`, `@ts-ignore`, `as unknown as`. Dùng `unknown` + narrowing.
- Trạng thái đóng: union literal (`'PENDING' | 'ACTIVE'`) hoặc enum đã có — không string tự do.
- Tên file: **kebab-case** (`job-card.tsx`, `apply.dto.ts`). Component `PascalCase`, hàm/biến `camelCase`, hằng `UPPER_SNAKE`.
- Import: tuyệt đối qua alias `@/` (web). Không vượt ranh giới (ARCHITECTURE §3.3).
- Định dạng: Prettier (2 space, single quote, trailing comma, width 100) — *cần duyệt devDependency*.
- Lint: hiện `npm run lint` = `tsc --noEmit`. Đề xuất thêm ESLint (`next/core-web-vitals`, `@typescript-eslint`, `import/no-restricted-paths`) — *cần duyệt*.

## 3. Web (Next.js + React)
- Component chỉ nhận props có type; không gọi `fetch`/api-client trực tiếp — qua hook feature.
- Hook server state: `useXxx` (query), `useCreateXxx/useUpdateXxx` (mutation). Query key chỉ lấy từ `features/<f>/api/keys.ts`.
- Mutation thành công → `invalidateQueries` theo key; không refetch thủ công.
- Không dùng `useEffect` để đồng bộ state derived hoặc gọi API.
- Logic nghiệp vụ không nằm trong JSX: dùng predicate (`canApply`) ở `utils/`.
- Form: `<form onSubmit>` + validate client tối thiểu + hiển thị `ApiError.message` từ server. Nút submit disable khi pending.
- Tailwind: dùng token trong `tailwind.config` (DESIGN_SYSTEM). Ghép class bằng `cn()`. Không màu hex rời rạc.
- Accessibility: label cho input, `button` thật cho hành động, focus visible, alt cho ảnh.

## 4. Core (NestJS)
- Mỗi module tách file: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/*.dto.ts`, `entities/*.entity.ts`.
- DTO validate bằng class-validator; `ValidationPipe({ whitelist: true, transform: true })`.
- Response DTO/serializer: không trả `passwordHash`, token, storage key.
- Lỗi: throw `HttpException` Nest chuẩn trong service; `AllExceptionsFilter` map ra `{ code, message }`. `code` dạng `UPPER_SNAKE` (vd `JOB_NOT_OPEN`).
- Transaction: `dataSource.transaction(async em => ...)`; mọi `enqueueEvent` nằm trong transaction đó.
- Query builder/SQL: cú pháp MySQL 8, tham số hóa (`:param`), không nối chuỗi.
- Không đọc repository của module khác — dùng service export.

## 5. Python (AI)
- Python 3.11, type hint đầy đủ, Pydantic v2 cho dữ liệu biên.
- Tên: module/hàm `snake_case`, class `PascalCase`.
- Format/lint: `ruff format` + `ruff check`; type `mypy --strict` cho `services/`, `adapters/` — *cần duyệt*.
- async I/O (aiomysql, aio-pika, httpx); không gọi blocking trong event loop (parse PDF chạy `run_in_executor`).
- Consumer: idempotent theo khóa nghiệp vụ, lỗi không phục hồi → reject sang DLQ.

## 6. Database
Xem `DATABASE_CONVENTIONS.md`. Mọi thay đổi schema qua TypeORM migration (up + down).

## 7. Git
- Branch: `feat/<scope>-<mo-ta>`, `fix/...`, `refactor/...`, `docs/...`.
- Commit Conventional Commits: `feat(jobs): add fulltext search`. Một commit = một thay đổi mạch lạc.
- PR: mô tả, story ID, ảnh UI (nếu có), check đã chạy.
