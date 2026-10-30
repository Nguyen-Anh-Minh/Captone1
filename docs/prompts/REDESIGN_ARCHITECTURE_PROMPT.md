# Prompt tái thiết kế kiến trúc SSCIP (dán vào Claude Code)

## Bước 0 – Cài skills (chạy 1 lần, từ thư mục repo)
```bash
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add vercel-labs/agent-skills --skill vercel-composition-patterns
npx skills add vercel-labs/next-skills --skill next-best-practices
npx skills add Kadajett/agent-nestjs-skills --skill nestjs-best-practices
npx skills add aiskillstore/marketplace --skill fastapi-mastery --agent claude-code
```
Đọc nội dung SKILL.md của từng skill trước khi cài (skill bên thứ 3 chưa được kiểm định).

---

## PROMPT 1 – Thiết kế tài liệu kiến trúc (Phase 0, không sửa code)

```
Bạn là Software Architect cho dự án SSCIP (Next.js 14 + NestJS 10/TypeORM/MySQL 8.4 + FastAPI).

QUY TẮC TOKEN:
- Chỉ đọc AGENTS.md và docs/PROJECT_MEMO.md trước. Không quét toàn repo.
- Chỉ mở thêm file khi thật cần: apps/*/package.json, requirements.txt, cây thư mục `apps/*/src` (chỉ tên file), backend/core/src/entities/index.ts, docs/IMPLEMENTATION_ROADMAP.md, docs/OPEN_DECISIONS.md.
- Không đọc *.docx, *.pdf, node_modules, db/*.sql cũ.

NHIỆM VỤ: làm task Phase 0 trong PROJECT_MEMO.md (0.1 → 0.3), tạo/ghi đè:
1. docs/ARCHITECTURE.md
   - Tổng quan C4 (context, container) bằng mermaid.
   - WEB: feature-first Bulletproof React áp cho Next.js App Router:
     * frontend/src/app/ chỉ routing, route groups (public), (auth), student/, employer/, admin/ với layout.tsx riêng; page.tsx mỏng, chỉ ghép feature.
     * src/features/<feature>/{api,components,hooks,types,utils} — chỉ tạo thư mục cần.
     * shared: src/components/{ui,layout,feedback}, src/lib/{api-client,query-client,auth}, hooks, types, utils, config.
     * Hướng phụ thuộc shared → features → app; cấm feature import nội bộ feature khác; cấu hình ESLint `import/no-restricted-paths` để cưỡng chế.
     * Server Component mặc định; "use client" ở lá; React Query cho server state; URL search params cho filter/phân trang; middleware.ts chặn route theo role.
     * Một api-client duy nhất: fetch wrapper, gắn JWT, refresh token, map lỗi {code,message}.
   - CORE: NestJS modular monolith, 1 module/bounded context (auth, users, profile, skills, cvs, companies, jobs, applications, match, interviews, competency, notifications, moderation, admin).
     * Cấu trúc module: controller (HTTP) → service (use case) → repository TypeORM; dto/, entities/, domain/ (status machine, policy thuần) khi cần.
     * common/ (guards JwtAuthGuard/RolesGuard/Ownership, decorators, filters, interceptors, pagination), infrastructure/ (database, outbox+relay, rabbitmq, s3, redis, ai-client) sau interface + DI token.
     * Module chỉ giao tiếp qua service được export hoặc domain event (outbox). Không dùng repository của module khác.
   - AI: FastAPI lớp api/routes, consumers, services, adapters (okf, llm_gateway, storage, cache), repositories (chỉ bảng AI – ADR-05), schemas, core (pii, logging, errors).
   - Luồng runtime chính: upload CV → outbox → RabbitMQ → AI parse → cv.parsed → notify; tính Match Score có cache Redis.
   - Bảng ánh xạ ADR-01..10.
2. docs/FEATURE_MAP.md – bảng: Portal | Route | Feature folder (web) | Core module | Endpoint chính | User story ID | MoSCoW.
3. docs/BUSINESS_RULES.md – state machine CV, Job, Application, Company, Interview (mermaid stateDiagram) + permission matrix role × hành động + predicate tên rõ (canApply, canWithdraw, canPublishJob...).
4. docs/CODE_CONVENTIONS.md – đặt tên file (kebab-case), TS strict, ESLint/Prettier, NestJS DTO/exception, Python ruff + mypy, commit convention.
5. docs/TESTING_AND_QUALITY.md – Jest (core unit + e2e supertest), Vitest/RTL (web), pytest (ai), gate CI.
6. docs/DESIGN_SYSTEM.md – Tailwind tokens (màu, spacing, radius, typography), component cơ bản, badge trạng thái thống nhất, 3 trạng thái loading/empty/error, responsive.

RÀNG BUỘC:
- Không bịa endpoint/field/status: lấy từ code thực tế và entities; chỗ chưa chắc ghi "TBD" và thêm vào docs/OPEN_DECISIONS.md.
- Không thêm thư viện ngoài stack AGENTS.md §4 (ngoại lệ đề xuất: ESLint plugin, Prettier, Vitest – ghi rõ "cần duyệt").
- Tối giản, không over-engineer: capstone 12 tuần, 5 người.

KẾT THÚC: cập nhật docs/PROJECT_MEMO.md (bảng trạng thái, NEXT TASK = 1.1, progress log). Trả lời ngắn: danh sách file đã tạo + câu hỏi mở.
```

---

## PROMPT 2 – Prompt lặp lại cho MỌI task tiếp theo (dùng hằng ngày)

```
Đọc AGENTS.md và docs/PROJECT_MEMO.md. Thực hiện đúng "NEXT TASK" (một task duy nhất).
- Chỉ đọc file/thư mục task đó cần (theo bảng AGENTS.md §3). Không đọc lại tài liệu đã DONE nếu không liên quan.
- Trước khi viết code mới: tìm component/hook/service có sẵn để tái sử dụng.
- Tuân thủ docs/ARCHITECTURE.md và hướng phụ thuộc. Code clean: hàm nhỏ, tên rõ, không any, không code chết.
- Chạy check tương ứng (AGENTS.md §9) và báo kết quả thật.
- Cập nhật PROJECT_MEMO.md: bảng trạng thái, progress log 1 dòng, NEXT TASK kế tiếp.
- Không commit trừ khi tôi yêu cầu.
```

## PROMPT 3 – Scaffold Web (Phase 4.1, ví dụ cụ thể)

```
Đọc AGENTS.md, docs/PROJECT_MEMO.md, docs/ARCHITECTURE.md (phần WEB).
Làm task 4.1: chuyển frontend sang cấu trúc src/ feature-first.
1. Thêm Tailwind CSS, @tanstack/react-query, ESLint (next + import/no-restricted-paths).
2. Tạo src/lib/api-client.ts (fetch, base URL từ env, JWT, refresh 1 lần khi 401, ApiError {code,message}), src/lib/query-client.ts, src/app/providers.tsx.
3. Di chuyển 4 trang hiện có (/, /jobs, /login, /register) vào route groups, logic sang features/auth và features/jobs. Xóa frontend/lib/api.ts cũ sau khi thay thế.
4. Tạo layout rỗng cho student/, employer/, admin/ + middleware.ts chặn role.
5. Chạy npm run lint && npm run build trong frontend. Cập nhật memo.
```

## PROMPT 4 – Refactor 1 module Core (Phase 2.x, ví dụ jobs)

```
Đọc AGENTS.md, docs/PROJECT_MEMO.md, phần CORE của docs/ARCHITECTURE.md, rule Job trong docs/BUSINESS_RULES.md.
Refactor module jobs (backend/core/src/modules/jobs/jobs.ts) sang cấu trúc chuẩn: jobs.module.ts, jobs.controller.ts, jobs.service.ts, dto/, entities/ (chuyển entity Job từ entities/index.ts), domain/job-status.ts nếu có transition.
Giữ nguyên hành vi API. Query viết cho MySQL (FULLTEXT ngram). Viết jobs.service.spec.ts cho rule chính.
Chạy npm run lint && npm test && npm run build trong backend/core. Cập nhật memo.
```
