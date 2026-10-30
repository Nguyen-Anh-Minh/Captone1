# PHÂN CÔNG — Redesign theo Figma CareerIgnite

Figma: https://www.figma.com/design/amn2vcoplwOdaRzYtpIC4V/CareerIgnite-Website-fully-Interactive---UI--Community---Copy-?node-id=4105-1166

## Cấu trúc thư mục

```
Captone1/
├── frontend/                 ← FE-1, FE-2 (Next.js 14, Tailwind)
│   └── src/
│       ├── app/              # routing: (public) (auth) student/ employer/ admin/
│       ├── features/<tên>/   # api, components, hooks, types — MỖI NGƯỜI 1 NHÓM FEATURE
│       ├── components/       # ui/ layout/ feedback/ dùng chung (FE-1 sở hữu)
│       └── styles/ config/ lib/
├── backend/
│   ├── core/                 ← BE-1, BE-2 (NestJS + TypeORM + MySQL)
│   │   └── src/modules/<module>/
│   └── ai/                   ← BE-3 (Python FastAPI: parse CV, matching, trợ lý AI)
├── db/  docs/  docker-compose.yml
```

## Màn hình trong Figma
Header 1/2, Footer, Chọn vai trò, 5. Việc làm, Chi tiết việc làm, 6. Hồ sơ CV, 7. Lộ trình học,
8. Đơn ứng tuyển, 9. Trợ lý AI, 10. Tuyển dụng (nhà tuyển dụng), 11. Đơn ứng viên, Chi tiết ứng viên.
Màu chủ đạo: xanh navy (nút "Tôi là ứng viên tìm việc", footer), nền trắng, card bo góc viền xanh nhạt.

## Frontend (2 người) — `frontend/`

| Người | Màn hình Figma | Thư mục làm việc |
|---|---|---|
| **FE-1** — Khung + Ứng viên | Design tokens, Header 1/2, Footer, Trang chủ, Chọn vai trò, Đăng nhập/Đăng ký, 5. Việc làm, Chi tiết việc làm, 6. Hồ sơ CV | `src/styles/`, `tailwind.config.ts`, `src/components/{ui,layout}/`, `src/app/(public)`, `src/app/(auth)`, `src/features/{auth,jobs,cvs,profile}/` |
| **FE-2** — Ứng viên nâng cao + Nhà tuyển dụng + Admin | 7. Lộ trình học, 8. Đơn ứng tuyển, 9. Trợ lý AI, 10. Tuyển dụng, 11. Đơn ứng viên, Chi tiết ứng viên, Admin | `src/app/student/{roadmap,applications,assistant}`, `src/app/employer/`, `src/app/admin/`, `src/features/{applications,roadmap,assistant,employer-jobs,applicants,company,admin-*}/` |

Quy tắc: FE-1 làm xong `components/ui` + tokens **trước** (tuần 1) để FE-2 dùng lại; FE-2 không sửa `components/` mà nhờ FE-1.

## Backend (3 người) — `backend/`

| Người | Phục vụ màn hình | Thư mục làm việc |
|---|---|---|
| **BE-1** — Tài khoản & Ứng viên | Chọn vai trò, Đăng nhập, Hồ sơ CV, Lộ trình học | `backend/core/src/modules/{auth,users,profile,skills,cvs}/`, module mới `competency/` (lộ trình học) |
| **BE-2** — Việc làm & Tuyển dụng | Việc làm, Chi tiết việc làm, Đơn ứng tuyển, Tuyển dụng, Đơn ứng viên, Chi tiết ứng viên, Admin | `backend/core/src/modules/{jobs,companies,applications,notifications,moderation,admin}/`, `src/migrations/` |
| **BE-3** — AI | Trợ lý AI, % phù hợp trên Việc làm / Ứng viên, phân tích CV | `backend/ai/app/` (services, api/routes, adapters), `backend/core/src/modules/match/`, `backend/core/src/infrastructure/ai-client/` |

Quy tắc: migration DB chỉ BE-2 gộp (người khác gửi PR migration cho BE-2 review). Endpoint mới ghi vào `docs/FEATURE_MAP.md` trước khi FE gọi.

## Cặp phối hợp FE ↔ BE
- FE-1 ↔ BE-1 (auth, hồ sơ, CV) và BE-2 (việc làm)
- FE-2 ↔ BE-2 (đơn ứng tuyển, tuyển dụng, admin) và BE-3 (trợ lý AI, lộ trình)

## Endpoint còn thiếu (TBD — cần làm)
- BE-1: `GET/PUT /students/me/roadmap` (Lộ trình học)
- BE-2: duyệt công ty `/admin/companies`, phỏng vấn `/interviews`
- BE-3: `POST /assistant/chat` (Trợ lý AI) — gọi qua LLM Gateway Adapter
