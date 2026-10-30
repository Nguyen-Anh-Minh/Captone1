# Prompt làm lại giao diện Web — SSCIP (Smart Career & Internship Platform)

> Cách dùng: mở Claude Code tại thư mục repo, dán **PROMPT CHÍNH** bên dưới. Làm theo từng giai đoạn (R0 → R5),
> mỗi giai đoạn là một task trong `PROJECT_MEMO.md`. Không làm hết trong một lần.

---

## Phần A — Thẩm định giao diện hiện tại (để Claude hiểu vì sao phải làm lại)

Giao diện đang chạy (Task 4.1–5.1) **đúng chức năng nhưng không có bản sắc**:

1. **Không có ý tưởng thị giác.** Nền xám `slate-50`, card trắng bo `rounded-xl`, nút xanh `blue-600` — đây là mặc định của Tailwind. Nhìn vào không biết đây là sản phẩm việc làm cho sinh viên Việt Nam hay một dashboard bất kỳ.
2. **Màu không mang nghĩa.** Xanh dương chung chung, không gắn với ngành tuyển dụng, trường học, hay sự tin cậy. Màu nhấn = màu nút = màu link = màu logo → không có thứ bậc.
3. **Typography phẳng.** Một font, chỉ đổi cỡ. Tiêu đề trang chủ là câu khẩu hiệu đặt trong một card — không có nhịp, không có điểm nhìn.
4. **Trang chủ rỗng.** Một card + một nút. Không cho người xem biết sản phẩm khác gì: CV được AI phân tích, điểm phù hợp với từng tin, lộ trình kỹ năng.
5. **Thẻ việc làm thiếu thông tin quyết định.** Không có logo/tên viết tắt công ty, không có kỹ năng yêu cầu, không có thời gian đăng, không có điểm phù hợp — sinh viên phải mở từng tin.
6. **Portal không dùng được trên điện thoại.** Sidebar ẩn dưới 768px và không có menu thay thế → không chuyển trang, không đăng xuất được.
7. **Trạng thái và dữ liệu không được "dàn trang".** Badge, skeleton, empty state đúng nhưng chưa có phong cách chung; skeleton chỉ là khối xám.

Kết luận: giữ nguyên **kiến trúc và luồng dữ liệu** (features, hooks, api-client), **làm lại toàn bộ lớp trình bày**.

---

## Phần B — PROMPT CHÍNH (dán vào Claude Code)

```
Bạn vừa là Senior Product Designer vừa là Frontend Engineer, kiêm người thẩm định nghệ thuật khó tính.
Nhiệm vụ: thiết kế lại TOÀN BỘ giao diện Web của SSCIP — nền tảng giúp sinh viên Việt Nam
(Đại học Duy Tân) tìm thực tập/fresher: tải CV → AI phân tích → điểm phù hợp với từng tin → ứng tuyển;
nhà tuyển dụng đăng tin và sàng lọc; admin kiểm duyệt.

## 0. Quy trình bắt buộc (tiết kiệm token)
- Đọc AGENTS.md, docs/PROJECT_MEMO.md, rồi docs/prompts/UI_REDESIGN_PROMPT.md (file này, Phần C–F).
- Chỉ đọc thêm: frontend/src/** (cây thư mục + file bạn sửa), docs/DESIGN_SYSTEM.md, docs/FEATURE_MAP.md.
- KHÔNG sửa backend/core, backend/ai, API, business rule, hooks/api của features (chỉ sửa lớp trình bày).
- Làm theo từng giai đoạn R0→R5 ở Phần F; mỗi giai đoạn xong: lint + build, chụp màn hình,
  cập nhật PROJECT_MEMO.md, dừng lại báo cáo.

## 1. Ràng buộc kỹ thuật
- Giữ stack: Next.js 14 App Router, Tailwind 3, React Query 5. Không thêm thư viện UI (shadcn, MUI, Chakra, Framer Motion...).
- Được phép đề xuất (phải hỏi trước khi cài): một bộ icon SVG duy nhất (lucide-react).
- Font qua next/font/google, phải hỗ trợ subset 'vietnamese'.
- Tôn trọng ranh giới import: shared (components/lib/...) không import features; feature không import feature khác.
- Giữ nguyên tên export của components dùng chung nếu có thể; nếu đổi API thì sửa mọi chỗ dùng trong cùng giai đoạn.
- Mọi màu/khoảng cách/bo góc đi qua token (CSS variables + tailwind.config). Không viết mã màu hex rời trong component.

## 2. Tiêu chí "không quá AI" (từ chối các thứ sau)
- Gradient tím/xanh, glassmorphism, blob/sóng trang trí, hình 3D minh hoạ, ảnh stock người cười.
- Icon lấp lánh ✨, emoji làm icon, chữ "AI-powered" làm khẩu hiệu.
- Mọi thứ bo tròn 16–24px, đổ bóng lớn mềm, card lồng card.
- Vòng tròn phần trăm (ring gauge) cho mọi chỉ số.
- Văn bản marketing rỗng ("Unlock your potential"). Viết tiếng Việt cụ thể, có thông tin.
AI là một công cụ bên trong sản phẩm, không phải chủ đề trang trí.

## 3. Kết quả mong đợi
Một giao diện có cá tính rõ (Phần C), nhất quán từ trang công khai đến 3 portal, đẹp ở 1440px,
dùng tốt ở 375px, đạt WCAG AA về tương phản, và đủ 3 trạng thái loading/empty/error ở mọi màn.
```

---

## Phần C — Định hướng nghệ thuật: "Bảng tin việc làm" (Editorial job board)

**Ý tưởng:** cảm giác của một **bảng tin tuyển dụng in trên giấy tốt / tạp chí nghề nghiệp** — chữ là nhân vật chính, nhiều khoảng trắng có chủ đích, đường kẻ mảnh thay cho bóng đổ, màu ít nhưng có nghĩa. Đáng tin như văn phòng hướng nghiệp của trường, không phô trương như app khởi nghiệp.

**Ba từ khoá:** *Rõ ràng — Ấm áp — Đáng tin.*

### C1. Bảng màu (token)
| Token | Vai trò | Gợi ý |
|---|---|---|
| `--paper` | Nền trang | trắng ngà ấm `#FAF8F3` |
| `--surface` | Nền khối nội dung | `#FFFFFF` |
| `--ink` | Chữ chính | xanh than gần đen `#1B2430` |
| `--ink-muted` | Chữ phụ | `#5B6573` |
| `--line` | Đường kẻ, viền | `#E4DFD3` (be ấm, không dùng xám lạnh) |
| `--accent` | Hành động chính, điểm nhấn duy nhất | đỏ son / cam đất `#C2410C` (ấm, gợi Việt Nam, khác hẳn xanh mặc định) |
| `--accent-ink` | Chữ trên nền accent | `#FFFFFF` |
| `--brand` | Logo, liên kết, trạng thái "đang chọn" | xanh rêu đậm `#1F4D3F` |
| Semantic | success / warning / danger / info | xanh lá `#2F7A4F`, vàng đất `#A16207`, đỏ `#B91C1C`, xanh lam xám `#3B6EA5` — độ bão hoà thấp, hợp nền giấy |

Quy tắc: **chỉ một màu accent cho mỗi màn hình** (nút chính). Link dùng `--brand` gạch chân khi hover. Không dùng accent cho trang trí.

### C2. Chữ
- **Tiêu đề (display):** một serif có tiếng Việt — ưu tiên `Lora` hoặc `Source Serif 4` (đậm 600–700). Dùng cho H1/H2 trang công khai và tiêu đề trang trong portal.
- **Giao diện & nội dung:** `Be Vietnam Pro` 400/500/600.
- **Số liệu** (lương, điểm, đếm): `font-variant-numeric: tabular-nums`.
- Thang chữ: 12 / 14 / 16 / 20 / 28 / 40 / 56px. Dòng nội dung tối đa ~70 ký tự.

### C3. Hình khối & nhịp
- Lưới 4px; khoảng cách khối 24/32/48px.
- Bo góc nhỏ: 6px (input, nút), 10px (khối lớn). Không bo tròn kiểu viên thuốc trừ tag kỹ năng.
- Phân tách bằng **đường kẻ 1px `--line`**, không dùng bóng; bóng chỉ cho dialog/menu nổi.
- Icon: 1 bộ nét mảnh (lucide), 16/20px, cùng màu chữ.
- Chuyển động: 150–200ms, chỉ cho hover/focus/mở dialog. Tôn trọng `prefers-reduced-motion`.

### C4. Thành phần nhận diện
- **Logo chữ**: "SmartCareer" dạng wordmark serif + chấm accent nhỏ. Không vẽ biểu tượng tên lửa/cái cặp.
- **Avatar công ty**: ô vuông 40px, nền `--paper`, viền `--line`, 2 chữ cái đầu tên công ty (serif).
- **Điểm phù hợp (Match Score)**: KHÔNG dùng vòng tròn. Dùng **số lớn tabular + thanh ngang mảnh 4px** chia 3 vùng (<50 / 50–74 / ≥75) và dòng "Khớp 4/6 kỹ năng". Kết quả stub phải có nhãn "Dữ liệu thử nghiệm".
- **Tag kỹ năng**: chữ 12px, viền `--line`; kỹ năng sinh viên đã có → nền `--brand` nhạt + dấu ✓ (icon, không emoji); còn thiếu → viền đứt nét.
- **Trạng thái** (StatusBadge): chấm tròn 6px màu semantic + chữ, nền trong suốt — gọn, giống bảng biểu in.

---

## Phần D — Thiết kế từng màn (đặc tả)

### D1. Trang chủ `/` (công khai)
1. **Đầu trang**: wordmark trái; giữa: "Việc làm", "Cho nhà tuyển dụng"; phải: "Đăng nhập" (link) + "Tạo hồ sơ" (nút accent).
2. **Khối mở đầu** (không card): H1 serif 56px, 2 dòng, ví dụ *"Tìm kỳ thực tập đúng với kỹ năng của bạn."*; một đoạn 18px nói rõ 3 bước; ô tìm kiếm lớn (từ khoá + địa điểm) + nút "Tìm việc". Bên phải: **một thẻ việc làm thật** (lấy tin mới nhất) có điểm phù hợp minh hoạ — cho thấy sản phẩm, không minh hoạ trừu tượng.
3. **"Cách hoạt động"**: 3 cột đánh số 01/02/03 (serif), mỗi cột 1 câu: Tải CV → Xem mức phù hợp → Biết cần học thêm gì.
4. **"Việc mới đăng"**: 6 thẻ việc làm thật từ `GET /jobs` + link "Xem tất cả".
5. **Dải cho nhà tuyển dụng**: nền `--ink`, chữ sáng, 1 câu + nút viền "Đăng tin tuyển dụng".
6. **Chân trang**: tên dự án, Đại học Duy Tân, liên kết chính sách dữ liệu cá nhân (Luật 91/2025/QH15).

### D2. Danh sách việc làm `/jobs`
- Bố cục 2 cột ở ≥1024px: **bộ lọc trái 280px** (loại việc, lĩnh vực, địa điểm, Remote — chỉ các tham số API đang có; tham số chưa có thì không vẽ), **kết quả phải**.
- Thanh trên kết quả: "128 việc làm" (tabular) + sắp xếp (nếu API chưa hỗ trợ thì không hiện).
- **Thẻ việc làm** dạng hàng (row) phân tách bằng đường kẻ, không phải card nổi: avatar công ty · tiêu đề (16px/600) · công ty · loại · địa điểm · Remote · lương · tối đa 4 tag kỹ năng · "đăng 3 ngày trước". Sinh viên đã đăng nhập: thêm cột phải "Phù hợp 82" + nút lưu tin.
- Phân trang dưới cùng. Mobile: bộ lọc thành nút "Lọc" mở drawer.

### D3. Chi tiết việc làm `/jobs/[id]` (chưa có — làm khung khi tới Phase 5)
- Cột trái nội dung (mô tả, yêu cầu, quyền lợi) như một bài báo; cột phải dính (sticky): lương, loại, địa điểm, hạn nộp, nút "Ứng tuyển" (accent), "Lưu", và khối **Mức phù hợp** (D-C4) cho sinh viên.

### D4. Đăng nhập / Đăng ký
- Màn tách đôi ở ≥1024px: trái là form (rộng 400px) trên nền `--surface`; phải là nền `--paper` với một câu trích dẫn/sự thật ngắn về sản phẩm (serif, 28px) — không ảnh minh hoạ.
- Đăng ký: chọn vai trò bằng 2 ô lựa chọn lớn (Sinh viên / Nhà tuyển dụng) thay cho `<select>`; nhà tuyển dụng thấy ghi chú "cần quản trị viên duyệt".

### D5. Khung portal (Student / Employer / Admin)
- **Desktop ≥1024px**: sidebar 248px nền `--surface`, viền phải `--line`; nhóm mục có tiêu đề nhỏ in hoa; mục đang chọn: thanh dọc 2px `--brand` + chữ đậm. Dưới cùng: avatar chữ cái, tên, email, "Đăng xuất".
- **Topbar** (mọi cỡ màn): tiêu đề trang serif + breadcrumb ngắn; phải: chuông thông báo (đếm chưa đọc).
- **Mobile <1024px**: topbar có nút menu mở **drawer** chứa đúng menu sidebar + tài khoản + đăng xuất. (Sửa lỗi hiện tại: dưới 768px không có menu.)
- Màu nhận diện portal phân biệt bằng **nhãn nhỏ** cạnh wordmark ("Sinh viên" / "Nhà tuyển dụng" / "Quản trị"), không đổi cả bảng màu.

### D6. Student — Tổng quan `/student`
- Lời chào + **thanh tiến độ hồ sơ** (hồ sơ, kỹ năng, CV, đồng ý AI — mỗi mục là 1 bước có link).
- 3 khối số liệu dạng chữ (không card màu): Đơn đã nộp · Đang phỏng vấn · Tin đã lưu.
- "Việc phù hợp với bạn" (danh sách hàng như D2) và "Đơn gần đây" (bảng gọn với StatusBadge).
- Endpoint chưa có → hiển thị khối đó ở trạng thái "Sắp có", không bịa số liệu.

### D7. Student — Hồ sơ `/student/profile` (đã có logic, làm lại trình bày)
- Bố cục 2 cột: trái **thẻ hồ sơ** (tên, tiêu đề, lĩnh vực, địa điểm) + nút "Chỉnh sửa" mở chế độ sửa tại chỗ; phải **kỹ năng** dạng lưới tag có mức 1–5 hiển thị bằng 5 vạch nhỏ (không sao), thêm kỹ năng bằng ô gõ có gợi ý (combobox) thay cho `<select>` dài.

### D8. Employer & Admin
- Ưu tiên **mật độ thông tin**: bảng (DataTable) với hàng 44px, cột số căn phải, tiêu đề cột dính khi cuộn, hành động theo hàng ở menu "…".
- Admin kiểm duyệt: danh sách tin chờ duyệt dạng hàng đợi (trái danh sách, phải xem trước nội dung tin + 2 nút Duyệt/Từ chối có lý do).

### D9. Trạng thái dùng chung
- **Loading**: skeleton theo đúng hình khối của nội dung (hàng việc làm, hàng bảng), màu `--line`, shimmer rất nhẹ hoặc không.
- **Empty**: icon nét mảnh 32px + 1 câu nói rõ chuyện gì + 1 hành động tiếp theo (vd: "Chưa có kỹ năng nào. Thêm kỹ năng đầu tiên").
- **Error**: khung viền `--danger` mảnh, câu tiếng Việt dễ hiểu, nút "Thử lại".
- **Toast**: góc dưới trái, nền `--ink`, chữ sáng, icon trạng thái; tối đa 3.

---

## Phần E — Chất lượng & kiểm tra
- **Tương phản** ≥ 4.5:1 cho chữ thường, ≥ 3:1 cho chữ lớn/viền điều khiển. Kiểm tra từng cặp màu trong token và ghi vào DESIGN_SYSTEM.md.
- **Bàn phím**: mọi thao tác dùng được bằng Tab/Enter/Esc; focus ring 2px `--brand` offset 2px, không bao giờ `outline: none` mà không thay thế.
- **Responsive**: chụp màn hình mỗi màn ở **1440, 1280, 768, 375px**; không cuộn ngang; chạm tối thiểu 44px trên mobile.
- **Tiếng Việt**: kiểm tra dấu không bị cắt ở line-height nhỏ; không viết hoa toàn bộ câu tiếng Việt dài.
- **Hiệu năng**: không thêm ảnh nặng; font chỉ tải đúng weight dùng.
- **Mỗi giai đoạn**: `npm run lint && npm run build` pass; chạy dev server (`.claude/launch.json` → `sscip-web`) với Core thật nếu có, chụp màn hình trước/sau.

---

## Phần F — Lộ trình (mỗi dòng = 1 task trong PROJECT_MEMO.md)

| Giai đoạn | Nội dung | Xong khi |
|---|---|---|
| **R0** | Cập nhật `docs/DESIGN_SYSTEM.md` theo Phần C (token, chữ, hình khối, quy tắc "không quá AI", bảng tương phản) và đánh dấu **Đã khoá v2** sau khi user duyệt | User duyệt bản design system |
| **R1** | Nền tảng: token trong `globals.css` + `tailwind.config.ts`, font (serif + Be Vietnam Pro), viết lại `components/ui/*` và `components/feedback/*` theo phong cách mới (giữ API) | lint/build pass, ảnh chụp bộ component trên một trang tạm `/_ui` (xoá trước khi merge hoặc chặn ở production) |
| **R2** | Khung: header công khai, footer, `PortalShell` mới + topbar + **drawer mobile** | 3 portal dùng được ở 375px |
| **R3** | Trang công khai: `/`, `/jobs` (bộ lọc + hàng việc làm), `/login`, `/register` | ảnh 4 cỡ màn |
| **R4** | Student: `/student`, `/student/profile` | ảnh 4 cỡ màn, thao tác thêm/xoá kỹ năng vẫn chạy với Core thật |
| **R5** | Rà soát: tương phản, bàn phím, empty/error mọi màn, so ảnh trước/sau, cập nhật memo | checklist Phần E đạt |

Các màn chưa có tính năng (chi tiết việc làm, CV, đơn ứng tuyển, employer, admin) **chỉ áp dụng phong cách mới khi làm tính năng ở Phase 5**, theo đặc tả Phần D.

---

## Phần G — Câu tự hỏi trước khi báo "xong" (người thẩm định)
1. Che logo đi, nhìn một màn bất kỳ: có nhận ra là SSCIP không? Nếu giống một template Tailwind → chưa đạt.
2. Mỗi màn có đúng **một** điểm nhìn đầu tiên và **một** hành động chính không?
3. Có chỗ nào màu được dùng chỉ để trang trí không? Bỏ đi.
4. Sinh viên có quyết định được "nộp hay không" ngay từ danh sách việc làm không?
5. Có dòng chữ nào nói về AI mà không giúp người dùng làm gì không? Viết lại.
