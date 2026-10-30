# PHÂN CÔNG — Làm BE trước → FE sau → Ghép nối → Web chạy mượt

Figma: https://www.figma.com/design/amn2vcoplwOdaRzYtpIC4V/CareerIgnite-Website-fully-Interactive---UI--Community---Copy-?node-id=4105-1166

Nhóm 5 người: **BE-1, BE-2, BE-3** (backend) · **FE-1, FE-2** (frontend).

## Cấu trúc thư mục

```
Captone1/
├── backend/
│   ├── core/src/modules/<module>/   ← BE-1, BE-2 (NestJS + TypeORM + MySQL)
│   ├── core/src/migrations/         ← chỉ BE-2 gộp
│   └── ai/app/                      ← BE-3 (Python FastAPI)
├── frontend/src/                    ← FE-1, FE-2 (Next.js 14 + Tailwind)
│   ├── app/          # routing
│   ├── features/     # mỗi tính năng 1 thư mục
│   ├── components/   # dùng chung (FE-1 sở hữu)
│   └── lib/          # api-client — GIỮ NGUYÊN
├── docs/FEATURE_MAP.md              ← hợp đồng API (nguồn sự thật chung)
└── docker-compose.yml
```

## Màn hình trong Figma
Header, Footer, Trang chủ, Chọn vai trò, Đăng nhập/Đăng ký, Việc làm, Chi tiết việc làm, Hồ sơ CV,
Lộ trình học, Đơn ứng tuyển, Trợ lý AI, Tuyển dụng (nhà tuyển dụng), Đơn ứng viên, Chi tiết ứng viên, Admin.

---

## GIAI ĐOẠN 0 — Chuẩn bị (cả nhóm, 2–3 ngày)

| Việc | Ai | Xong khi |
|---|---|---|
| Mỗi người chạy được `docker compose up` (MySQL, Redis, RabbitMQ, MinIO, core, ai) | Cả 5 | `http://localhost:3001/api/v1/health` trả `ok` |
| **Hợp đồng API**: với mỗi màn Figma ghi endpoint, request, response mẫu vào `docs/FEATURE_MAP.md` | BE-1, BE-2, BE-3 viết · FE-1, FE-2 duyệt (FE biết màn cần dữ liệu gì) | Cả nhóm đồng ý, giảng viên xem |
| Quy ước Git: mỗi việc 1 nhánh `feat/<tên>`, PR vào `main`, 1 người review, CI xanh mới merge | Cả 5 | Có ghi trong README |

> Hợp đồng API đã chốt thì **không đổi tùy tiện** — muốn đổi phải báo cả nhóm và sửa `FEATURE_MAP.md` trước.

---

## GIAI ĐOẠN 1 — BACKEND (tuần 1–4)

### Tuần 1: Database
| Ai | Việc |
|---|---|
| BE-2 | Viết migration các bảng còn thiếu (lộ trình học, phỏng vấn, chat trợ lý AI, duyệt công ty); chạy up/down/up trên MySQL |
| BE-1, BE-3 | Gửi thiết kế bảng của mình cho BE-2 (PR migration, BE-2 review & gộp) |
| Cả 3 | Seed dữ liệu mẫu đủ để demo: 20 việc làm, 5 công ty, 10 kỹ năng, 3 tài khoản (student / business / admin) |

### Tuần 2–4: API
| Người | Màn Figma phục vụ | Module | Việc |
|---|---|---|---|
| **BE-1** — Tài khoản & Ứng viên | Chọn vai trò, Đăng nhập/Đăng ký, Hồ sơ CV, Lộ trình học | `backend/core/src/modules/{auth,users,profile,skills,cvs}`, mới: `competency/` | Hoàn thiện auth (chọn vai trò khi đăng ký, xác thực email), hồ sơ + kỹ năng, upload CV (consent, ≤5MB, 202); **mới** `GET/PUT /students/me/roadmap` |
| **BE-2** — Việc làm & Tuyển dụng | Trang chủ, Việc làm, Chi tiết việc làm, Đơn ứng tuyển, Tuyển dụng, Đơn ứng viên, Chi tiết ứng viên, Admin | `modules/{jobs,companies,applications,notifications,moderation,admin}`, mới: `interviews/` | Tìm kiếm/lọc việc làm (từ khóa, địa điểm, ngành, lương), số việc làm theo ngành (trang chủ), công ty TOP; ứng tuyển + đổi trạng thái qua status-machine; **mới** duyệt công ty, phỏng vấn |
| **BE-3** — AI | % phù hợp trên Việc làm & Ứng viên, phân tích CV, Trợ lý AI, gợi ý lộ trình | `backend/ai/app/`, `core/modules/match`, `core/infrastructure/ai-client` | Parse CV → kỹ năng; chấm điểm phù hợp + cache; **mới** `POST /assistant/chat` (qua LLM Gateway, che PII); gợi ý kỹ năng thiếu cho lộ trình học |

### Tiêu chí "BE xong" (bắt buộc trước khi FE ghép màn đó)
- [ ] Endpoint đúng hợp đồng trong `FEATURE_MAP.md`
- [ ] Unit test pass: `npm test` (core) / `pytest` (ai)
- [ ] Chạy thật với MySQL qua Docker, thử bằng Postman (lưu collection vào `docs/postman/`)
- [ ] Lỗi trả đúng dạng `{code, message}`; sai quyền trả 401/403
- [ ] Đánh dấu **(có)** trong `FEATURE_MAP.md`

### FE-1, FE-2 làm gì trong lúc này?
- Tuần 1: cùng viết/duyệt hợp đồng API.
- Tuần 2–4: **chỉ làm phần không cần API**:
  - FE-1: màu, font, khoảng cách từ Figma → `tailwind.config.ts`, `src/styles/tokens.ts`, `globals.css`; vẽ lại `components/ui` (nút, ô nhập, thẻ, badge…) và `components/layout` (Header, Footer). Giữ tên component và props cũ.
  - FE-2: test API của BE bằng Postman, báo lỗi cho BE; dựng khung tĩnh (không gọi API) các màn mới của mình.

---

## GIAI ĐOẠN 2 — FRONTEND (tuần 5–7)

FE làm màn nào khi API của màn đó đã đạt "BE xong". **Không sửa** `src/lib/`, `middleware.ts`, `features/*/api` trừ khi thêm endpoint mới.

| Người | Màn hình | Thư mục |
|---|---|---|
| **FE-1** | Trang chủ, Chọn vai trò, Đăng nhập/Đăng ký, Việc làm, Chi tiết việc làm, Hồ sơ CV | `src/app/(public)`, `src/app/(auth)`, `src/app/student/{profile,cv}`, `src/features/{auth,jobs,cvs,profile}` |
| **FE-2** | Lộ trình học, Đơn ứng tuyển, Trợ lý AI, Tuyển dụng, Đơn ứng viên, Chi tiết ứng viên, Admin | `src/app/student/{roadmap,applications,assistant}`, `src/app/employer/`, `src/app/admin/`, `src/features/{applications,roadmap,assistant,employer-jobs,applicants,company,admin-*}` |

Mỗi màn phải có: trạng thái **đang tải / trống / lỗi**, form báo lỗi rõ ràng, hiển thị đúng trên mobile.
FE-2 cần thêm component chung → nhờ FE-1 thêm vào `components/`.

---

## GIAI ĐOẠN 3 — GHÉP NỐI (tuần 8–9, cả 5 người)

Chạy toàn bộ `docker compose up --build` và đi hết các luồng chính. Mỗi luồng 1 người chịu trách nhiệm kiểm tra, lỗi ở đâu giao đúng người sở hữu sửa.

| Luồng | Chịu trách nhiệm | Các bước |
|---|---|---|
| 1. Ứng viên tìm việc | FE-1 + BE-2 | Trang chủ → Chọn "Tôi là ứng viên" → Đăng ký → Đăng nhập → Việc làm (lọc) → Chi tiết |
| 2. CV & phù hợp | BE-1 + BE-3 | Hồ sơ → đồng ý xử lý dữ liệu → upload CV → chờ PARSED → thấy % phù hợp ở Việc làm |
| 3. Ứng tuyển | FE-2 + BE-2 | Ứng tuyển → Đơn ứng tuyển → rút đơn |
| 4. Nhà tuyển dụng | FE-2 + BE-2 | Đăng ký công ty → Admin duyệt → Đăng tin → Đơn ứng viên → Chi tiết ứng viên → đổi trạng thái → ứng viên nhận thông báo |
| 5. AI | FE-2 + BE-3 | Trợ lý AI trả lời; Lộ trình học gợi ý kỹ năng thiếu |
| 6. Admin | FE-2 + BE-2 | Thống kê, khóa tài khoản, kiểm duyệt tin |

Ghi lỗi vào GitHub Issues, gắn nhãn `fe` / `be` / `ai`, gán đúng người.

---

## GIAI ĐOẠN 4 — WEB CHẠY MƯỢT (tuần 10–11)

| Ai | Việc |
|---|---|
| FE-1 | Ảnh tối ưu (`next/image`), font tự host, Lighthouse ≥ 85 trang chủ & Việc làm; responsive mobile |
| FE-2 | Cache React Query hợp lý (không gọi lại API thừa), skeleton khi tải, phân trang thay vì tải hết |
| BE-1 | Bảo mật: rate limit đăng nhập, kiểm tra quyền mọi endpoint, CV chỉ qua signed URL 5 phút |
| BE-2 | Index MySQL cho tìm kiếm/lọc việc làm; API danh sách < 300 ms với 1.000 tin |
| BE-3 | Cache điểm phù hợp (Redis), parse CV không chặn request, lỗi AI có thông báo thân thiện |
| Cả 5 | Test e2e các luồng ở Giai đoạn 3; CI xanh; deploy thử |

## Tuần 12 — Demo
Dữ liệu mẫu đẹp, kịch bản demo theo 6 luồng trên, mỗi người trình bày phần mình làm.

---

## Lịch tổng
| Tuần | BE-1 | BE-2 | BE-3 | FE-1 | FE-2 |
|---|---|---|---|---|---|
| 0 | Hợp đồng API | Hợp đồng API | Hợp đồng API | Duyệt hợp đồng | Duyệt hợp đồng |
| 1 | Thiết kế bảng | **Migration + seed** | Thiết kế bảng AI | Design tokens | Test API |
| 2–4 | API tài khoản, CV, lộ trình | API việc làm, ứng tuyển, admin | AI: CV, match, trợ lý | Components + Header/Footer | Test API + khung tĩnh |
| 5–7 | Sửa lỗi, hỗ trợ FE | Sửa lỗi, hỗ trợ FE | Sửa lỗi, hỗ trợ FE | **Màn ứng viên** | **Màn NTD, AI, admin** |
| 8–9 | Ghép nối | Ghép nối | Ghép nối | Ghép nối | Ghép nối |
| 10–11 | Bảo mật | Hiệu năng DB | Cache AI | Hiệu năng FE | UX + cache |
| 12 | Demo | Demo | Demo | Demo | Demo |

## Lệnh kiểm tra trước khi tạo PR
- Core: `cd backend/core && npm run lint && npm test && npm run build`
- AI: `cd backend/ai && pytest`
- Web: `cd frontend && npm run lint && npm run build`
