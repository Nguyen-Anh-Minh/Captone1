# PHÂN CÔNG NHIỆM VỤ — SSCIP (theo Figma CareerIgnite)

Figma: https://www.figma.com/design/amn2vcoplwOdaRzYtpIC4V/CareerIgnite-Website-fully-Interactive---UI--Community---Copy-?node-id=4105-1166

> ## ⚠️ 5 LUẬT CẢ NHÓM PHẢI NHỚ
> 1. **Làm BE trước, FE sau.** FE chỉ gọi API khi API đó đã được đánh dấu **(có)** trong `docs/FEATURE_MAP.md`.
> 2. **`docs/FEATURE_MAP.md` là hợp đồng API.** Muốn thêm/đổi endpoint → sửa file này trước, báo cả nhóm, rồi mới code.
> 3. **Chỉ sửa thư mục của mình.** Cần sửa chỗ của người khác → nhắn người đó, không tự sửa.
> 4. **Không push thẳng lên `main`.** Mỗi việc 1 nhánh `feat/<tên-việc>` → mở PR → 1 người review → CI xanh → mới merge.
> 5. **Chạy lệnh kiểm tra trước khi mở PR** (xem cuối file). Lỗi đỏ = chưa xong.

---

## Thứ tự làm của cả nhóm

```
Bước 1  Chuẩn bị + chốt hợp đồng API        (cả 5 người)
   ↓
Bước 2  Database + dữ liệu mẫu              (BE-2 chính, BE-1 & BE-3 gửi thiết kế bảng)
   ↓
Bước 3  Làm API                             (BE-1, BE-2, BE-3)   │ song song: FE làm phần không cần API
   ↓
Bước 4  Làm giao diện theo Figma, gọi API   (FE-1, FE-2)         │ song song: BE sửa lỗi, hỗ trợ FE
   ↓
Bước 5  Ghép nối, chạy thử toàn bộ luồng    (cả 5 người)
   ↓
Bước 6  Tối ưu cho web chạy mượt            (cả 5 người)
```

**Bước 1 — mọi người đều phải làm:**
- [ ] Clone repo, chạy `docker compose up --build`, mở được `http://localhost:3001/api/v1/health` (trả `ok`) và `http://localhost:3000`.
- [ ] Đọc `AGENTS.md` (luật code) và màn Figma của mình.
- [ ] BE viết hợp đồng API cho màn mình phụ trách vào `docs/FEATURE_MAP.md`: **endpoint, dữ liệu gửi lên, dữ liệu trả về (ví dụ JSON)**. FE đọc và xác nhận "màn này đủ dữ liệu chưa".

---

## Cấu trúc thư mục — ai ở đâu

```
Captone1/
├── backend/
│   ├── core/src/modules/      BE-1, BE-2   (NestJS)
│   ├── core/src/migrations/   CHỈ BE-2 gộp
│   └── ai/app/                BE-3         (Python FastAPI)
├── frontend/src/
│   ├── components/  styles/   CHỈ FE-1
│   ├── features/  app/        FE-1, FE-2 theo màn
│   └── lib/  middleware.ts    KHÔNG AI SỬA (đã chạy ổn)
└── docs/FEATURE_MAP.md        hợp đồng API — cả nhóm
```

---

# 🟦 BACKEND

## BE-1 — Tài khoản, Hồ sơ, CV, Lộ trình học

**Phục vụ màn Figma:** Chọn vai trò · Đăng nhập / Đăng ký · Hồ sơ CV · Lộ trình học
**Thư mục:** `backend/core/src/modules/` → `auth/`, `users/`, `profile/`, `skills/`, `cvs/`, **mới** `competency/`

**Nhiệm vụ:**
1. **Đăng ký có chọn vai trò** — `POST /auth/register` nhận `role` = `STUDENT` hoặc `BUSINESS` (màn "Chọn vai trò": *Tôi là ứng viên tìm việc* / *Tôi là nhà tuyển dụng*). Tài khoản `BUSINESS` ở trạng thái **PENDING** cho tới khi Admin duyệt.
2. **Đăng nhập / làm mới phiên / đăng xuất** — đã có (`/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`). Việc của bạn: chạy thử thật với MySQL, sửa lỗi nếu có.
3. **Xác thực email** (đang thiếu) — gửi mail chứa link, bấm link → tài khoản được kích hoạt. Ghi cách gửi mail đã chọn vào `docs/OPEN_DECISIONS.md`.
4. **Hồ sơ & kỹ năng** — đã có `GET/PUT /students/me/profile`, `GET /skills`, `PUT/DELETE /students/me/skills/:skillId`. Bổ sung field nếu màn Hồ sơ CV trên Figma cần thêm.
5. **Upload CV** — đã có. Kiểm tra kỹ các luật:
   - ❗ **Phải đồng ý xử lý dữ liệu (consent) trước khi upload** → nếu chưa đồng ý trả mã **428**.
   - ❗ Chỉ **PDF, DOCX hoặc ảnh JPG/PNG, tối đa 10 MB** (kiểm tra magic bytes; nâng từ 5 MB ngày 2026-11-26, xem `docs/BUSINESS_RULES.md`).
   - ❗ Upload trả **202** ngay, AI đọc CV chạy nền: `UPLOADED → PARSING → PARSED | FAILED`.
   - ❗ File CV **không bao giờ lộ đường dẫn thật**, chỉ trả link tạm hết hạn sau **5 phút**.
6. **Lộ trình học (mới)** — tạo module `competency/`:
   - `GET /students/me/roadmap` — trả danh sách kỹ năng cần học, tiến độ từng kỹ năng.
   - `PUT /students/me/roadmap/skills/:skillId/progress` — đánh dấu `NOT_STARTED` / `IN_PROGRESS` / `READY` (lộ trình tính lại mỗi lần đọc, không lưu từng mục, nên khoá theo kỹ năng).
   - Gợi ý kỹ năng thiếu lấy từ BE-3 (gọi qua service, **không** truy cập thẳng bảng của AI).
   - Gửi thiết kế bảng cho BE-2 tạo migration.

**Xong khi:** tất cả endpoint trên chạy được bằng Postman, có unit test, `FEATURE_MAP.md` đã ghi **(có)**.
**Làm việc chung với:** FE-1 (đăng nhập, hồ sơ, CV), FE-2 (lộ trình học), BE-3 (gợi ý kỹ năng).

---

## BE-2 — Việc làm, Ứng tuyển, Nhà tuyển dụng, Admin + Database

**Phục vụ màn Figma:** Trang chủ · Việc làm · Chi tiết việc làm · Đơn ứng tuyển · Tuyển dụng · Đơn ứng viên · Chi tiết ứng viên · Admin
**Thư mục:** `backend/core/src/modules/` → `jobs/`, `companies/`, `applications/`, `notifications/`, `moderation/`, `admin/`, **mới** `interviews/` · và **`backend/core/src/migrations/`**

**Nhiệm vụ:**
1. **⭐ Người giữ database (làm ĐẦU TIÊN, cả nhóm chờ bước này):**
   - Viết migration cho bảng mới: lộ trình học (BE-1), phỏng vấn, chat trợ lý AI (BE-3), duyệt công ty.
   - Chạy thử `up → down → up` trên MySQL không lỗi.
   - **Dữ liệu mẫu** đủ để demo: ~20 việc làm thuộc nhiều ngành, 5 công ty (có logo), 3 tài khoản `student / business / admin`.
   - ❗ Người khác muốn đổi bảng → gửi PR cho bạn review. **Không ai khác tự sửa migration.**
2. **Trang chủ** — API trả: số việc làm theo từng ngành (ví dụ "Kế toán – 1274 việc làm"), danh sách công ty TOP.
3. **Việc làm** — `GET /jobs` đã có; bổ sung lọc theo **từ khóa, địa điểm, ngành, mức lương**, có phân trang. `GET /jobs/:id` cho trang Chi tiết.
4. **Lưu việc làm** — đã có bookmark, kiểm tra lại.
5. **Ứng tuyển** — `POST /applications`, `GET /applications/me`, rút đơn `POST /applications/:id/withdraw`.
   - ❗ **Đổi trạng thái đơn CHỈ qua `status-machine`**, không set trực tiếp.
6. **Nhà tuyển dụng** — quản lý công ty `GET/PUT /companies/me`; đăng / sửa / đóng tin; xem đơn ứng viên theo tin; đổi trạng thái đơn.
7. **Phỏng vấn (mới)** — module `interviews/`: tạo lịch, ứng viên xem lịch.
8. **Thông báo** — khi đơn đổi trạng thái → ứng viên nhận thông báo.
9. **Admin** — thống kê, khóa/mở tài khoản, duyệt tin, **duyệt công ty (mới)**.

**Xong khi:** endpoint chạy bằng Postman, unit test pass, migration chạy được, có dữ liệu mẫu.
**Làm việc chung với:** FE-1 (trang chủ, việc làm), FE-2 (ứng tuyển, nhà tuyển dụng, admin), BE-1 & BE-3 (bảng mới).

---

## BE-3 — AI: đọc CV, % phù hợp, Trợ lý AI

**Phục vụ màn Figma:** Trợ lý AI · % phù hợp trên Việc làm & Chi tiết ứng viên · phân tích CV · gợi ý cho Lộ trình học
**Thư mục:** `backend/ai/app/` (toàn bộ) · `backend/core/src/modules/match/` · `backend/core/src/infrastructure/ai-client/`

**Nhiệm vụ:**
1. **Đọc CV** — nhận sự kiện CV mới qua RabbitMQ → đọc PDF/DOCX → rút kỹ năng → chuẩn hóa tên kỹ năng → lưu → báo `PARSED` hoặc `FAILED`.
   - ❗ Xử lý **lặp lại cùng 1 sự kiện không được tạo dữ liệu trùng**.
   - ❗ **Không ghi nội dung CV ra log.**
2. **% phù hợp CV ↔ việc làm** — `GET /match` đã có (đang là bản tạm, nhãn `STUB-NOT-OKF`). Hoàn thiện cách tính, trả thêm *kỹ năng khớp / kỹ năng thiếu* để FE hiển thị.
   - ❗ Lưu cache theo (phiên bản CV, việc làm, phiên bản tin, phiên bản model) — đổi CV thì điểm phải tính lại.
3. **Trợ lý AI (mới)** — `POST /assistant/chat`: người dùng hỏi → trả lời (gợi ý việc làm, góp ý CV…). Lưu lịch sử chat (gửi thiết kế bảng cho BE-2).
   - ❗ **Bắt buộc che thông tin cá nhân (tên, SĐT, email, CCCD…) trước khi gửi cho AI** — dùng `app/core/pii.py`. Đây là yêu cầu luật.
   - ❗ Gọi AI **chỉ qua `LlmGateway`**, không gọi thẳng nhà cung cấp.
4. **Gợi ý kỹ năng thiếu** — cung cấp cho BE-1 làm Lộ trình học.
5. Chốt nhà cung cấp AI (OpenAI / Gemini / …) với nhóm, ghi vào `docs/OPEN_DECISIONS.md`.

**Xong khi:** `pytest` pass, upload 1 CV thật → thấy trạng thái `PARSED` và % phù hợp trên việc làm.
**Làm việc chung với:** BE-1 (CV, lộ trình), FE-2 (trợ lý AI), FE-1 (% phù hợp trên Việc làm).

---

# 🟩 FRONTEND

> ❗ **Không sửa:** `frontend/src/lib/` (gọi API, đăng nhập), `frontend/src/middleware.ts` (phân quyền trang). Những phần này đã chạy ổn.
> ❗ **Không viết lại từ đầu.** Logic gọi API trong `features/*/api`, `features/*/hooks` giữ nguyên — chỉ làm lại **giao diện** theo Figma.
> ❗ **Mỗi màn bắt buộc có 3 trạng thái:** đang tải · không có dữ liệu · lỗi. Dự án chỉ làm cho **máy tính (desktop)**, không cần giao diện điện thoại.

## FE-1 — Bộ giao diện chung + Màn ứng viên

**Màn Figma:** Header · Footer · Trang chủ · Chọn vai trò · Đăng nhập / Đăng ký · Việc làm · Chi tiết việc làm · Hồ sơ CV
**Thư mục:** `frontend/src/styles/`, `tailwind.config.ts`, `src/app/globals.css`, **`src/components/`** (chỉ bạn sửa), `src/app/(public)/`, `src/app/(auth)/`, `src/app/student/{profile,cv}/`, `src/features/{auth,jobs,cvs,profile}/`

**Nhiệm vụ:**
1. **⭐ Làm ĐẦU TIÊN — trong lúc BE đang làm API (không cần API):**
   - Lấy **màu, font, cỡ chữ, bo góc, khoảng cách** từ Figma → `tailwind.config.ts`, `src/styles/tokens.ts`, `globals.css`. (Màu chủ đạo: xanh navy cho nút & footer, nền trắng, thẻ bo góc viền xanh nhạt.)
   - Vẽ lại `components/ui`: nút, ô nhập, thẻ, badge, tab, phân trang, hộp thoại…
   - Vẽ lại `components/layout`: **Header**, **Footer**.
   - ❗ **Giữ nguyên tên component và props** để các trang đang dùng không bị hỏng.
   - Xong phần này → báo FE-2 để FE-2 dùng lại.
2. **Khi API đã sẵn sàng**, làm từng màn:
   - **Trang chủ** — ô tìm kiếm, ngành nghề (số việc làm), công ty TOP, banner "Tôi là ứng viên tìm việc".
   - **Chọn vai trò** — 2 lựa chọn ứng viên / nhà tuyển dụng → sang Đăng ký với vai trò tương ứng.
   - **Đăng nhập / Đăng ký / Quên mật khẩu** — báo lỗi rõ bằng tiếng Việt.
   - **Việc làm** — bộ lọc, danh sách, phân trang, hiển thị % phù hợp (nếu đã có CV).
   - **Chi tiết việc làm** — thông tin, kỹ năng yêu cầu, % phù hợp + kỹ năng thiếu, nút **Ứng tuyển** / **Lưu**.
   - **Hồ sơ CV** — hồ sơ, kỹ năng, upload CV: hỏi đồng ý xử lý dữ liệu (khi API trả 428) → upload → tự cập nhật trạng thái cho tới khi đọc xong.
3. Nhận yêu cầu thêm component chung từ FE-2.

**Làm việc chung với:** BE-1, BE-2, BE-3 (% phù hợp), FE-2.

---

## FE-2 — Màn ứng viên nâng cao, Nhà tuyển dụng, Admin

**Màn Figma:** Lộ trình học · Đơn ứng tuyển · Trợ lý AI · Tuyển dụng · Đơn ứng viên · Chi tiết ứng viên · Admin
**Thư mục:** `src/app/student/{roadmap,applications,assistant}/`, `src/app/employer/`, `src/app/admin/`, `src/features/{applications,roadmap,assistant,employer-jobs,applicants,company,admin-*}/`

**Nhiệm vụ:**
1. **Trong lúc BE đang làm API (không cần API):**
   - Dùng **Postman thử API** BE vừa làm, báo lỗi cho BE (bạn là người dùng API đầu tiên).
   - Dựng khung tĩnh các màn của mình (dữ liệu giả, chưa gọi API) để sẵn bố cục.
2. **Khi API đã sẵn sàng**, gắn API vào từng màn:
   - **Đơn ứng tuyển** (ứng viên) — danh sách đơn, trạng thái (badge màu), rút đơn có hộp xác nhận.
   - **Lộ trình học** — kỹ năng cần học, tiến độ, đánh dấu đã học.
   - **Trợ lý AI** — khung chat: gửi câu hỏi, hiện "đang trả lời…", lịch sử chat.
   - **Tuyển dụng** (nhà tuyển dụng) — form đăng tin (theo Figma: ngày, số lượng, ngân sách, hình thức…), danh sách tin, sửa, đóng tin.
   - **Đơn ứng viên** — danh sách ứng viên theo từng tin, sắp xếp theo % phù hợp.
   - **Chi tiết ứng viên** — hồ sơ, kỹ năng, % phù hợp, nút đổi trạng thái (duyệt / từ chối / mời phỏng vấn).
   - **Admin** — thống kê (biểu đồ Recharts), quản lý tài khoản, duyệt công ty, kiểm duyệt tin.
3. ❗ **Cần component chung mới → nhờ FE-1**, không tự thêm vào `components/`.
4. ❗ Ẩn nút theo vai trò chỉ để đẹp — **bảo mật thật nằm ở BE**.

**Làm việc chung với:** BE-2, BE-3 (trợ lý AI), BE-1 (lộ trình học), FE-1.

---

# 🔗 GHÉP NỐI — cả 5 người

Chạy toàn bộ `docker compose up --build`, đi hết từng luồng như người dùng thật. Mỗi luồng có **1 người chịu trách nhiệm kiểm tra**; lỗi → tạo GitHub Issue, gắn nhãn `fe` / `be` / `ai`, gán đúng người sở hữu.

| # | Luồng | Người kiểm tra | Các bước |
|---|---|---|---|
| 1 | Ứng viên tìm việc | **FE-1** | Trang chủ → Chọn vai trò → Đăng ký → Đăng nhập → Việc làm (lọc) → Chi tiết |
| 2 | CV & % phù hợp | **BE-3** | Hồ sơ → đồng ý xử lý dữ liệu → upload CV → chờ đọc xong → thấy % phù hợp |
| 3 | Ứng tuyển | **BE-2** | Ứng tuyển → Đơn ứng tuyển → rút đơn |
| 4 | Nhà tuyển dụng | **FE-2** | Đăng ký công ty → Admin duyệt → đăng tin → xem ứng viên → đổi trạng thái → ứng viên nhận thông báo |
| 5 | AI | **BE-3** | Trợ lý AI trả lời · Lộ trình học có gợi ý |
| 6 | Admin | **BE-1** | Thống kê, khóa tài khoản, kiểm duyệt tin |

**Hoàn thành khi:** cả 6 luồng chạy hết từ đầu tới cuối không lỗi.

# ⚡ CHO WEB CHẠY MƯỢT

| Người | Việc |
|---|---|
| FE-1 | Tối ưu ảnh (`next/image`), font; điểm Lighthouse ≥ 85 ở Trang chủ & Việc làm; kiểm tra trên các màn hình máy tính phổ biến (1366px, 1920px) |
| FE-2 | Không gọi API thừa (cache React Query); hiện khung xám (skeleton) khi tải; phân trang thay vì tải hết |
| BE-1 | Bảo mật: giới hạn số lần đăng nhập sai, kiểm tra quyền **mọi** endpoint |
| BE-2 | Thêm index MySQL cho tìm kiếm/lọc; API danh sách việc làm trả về < 300 ms |
| BE-3 | Cache điểm phù hợp (Redis); AI lỗi → thông báo thân thiện, không làm treo trang |

---

## ✅ Lệnh kiểm tra trước khi mở PR

| Phần | Lệnh |
|---|---|
| Core (BE-1, BE-2, BE-3 phần match) | `cd backend/core && npm run lint && npm test && npm run build` |
| AI (BE-3) | `cd backend/ai && pytest` |
| Web (FE-1, FE-2) | `cd frontend && npm run lint && npm run build` |

**Tất cả phải xanh mới mở PR.**
