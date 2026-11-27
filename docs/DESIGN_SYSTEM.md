# DESIGN_SYSTEM.md — SSCIP

> Đề xuất v1 (chưa khóa). Khi team duyệt, đổi dòng này thành "Đã khóa" và không tự ý đổi brand/màu/spacing.
> Màn hình chi tiết: C1SE100-User-interface-design v1.1.

## 1. Nguyên tắc
Sạch, đáng tin, thân thiện sinh viên; dữ liệu rõ ràng cho HR/Admin. Không giao diện "AI dashboard" màu mè. Chỉ làm cho máy tính (desktop, tối thiểu 1280px); không làm giao diện điện thoại/tablet.

## 2. Token (Tailwind `theme.extend`)
| Nhóm | Token | Giá trị đề xuất |
|---|---|---|
| Primary | `primary-50…900` | xanh dương (`primary-600` #2563EB) |
| Neutral | `slate-*` | nền, viền, chữ |
| Semantic | `success` #16A34A · `warning` #D97706 · `danger` #DC2626 · `info` #0284C7 | |
| Font | `font-sans` | Inter / Be Vietnam Pro (hỗ trợ tiếng Việt) |
| Cỡ chữ | `text-xs…text-3xl` | body `text-sm`(14px) cho portal, `text-base` cho public |
| Spacing | thang 4px Tailwind | khoảng cách khối `gap-4`/`gap-6` |
| Radius | `rounded-md` input/nút, `rounded-xl` card | |
| Shadow | `shadow-sm` card, `shadow-lg` dialog | |
Màu khai báo bằng CSS variable trong `globals.css` để hỗ trợ dark mode sau này.

### 2.1 Tông nhận diện (`sc.tone-*`, thêm 2026-11-25)
Dùng để tô ô chữ viết tắt / avatar của công ty, kỹ năng, ô thống kê, để danh sách dễ phân biệt. **Chỉ để trang trí**: không dùng cho trạng thái (trạng thái theo §4 và `sc-success-*`, `sc-error-*`, `sc-match-*`). Gán bằng `toneOf(tên)` trong `src/utils/tone.ts` (cùng tên luôn cùng màu). Mọi cặp nền/chữ đạt tương phản WCAG AA (≥ 4.5:1) cho chữ 13–15 px đậm.

| Tông | Nền | Chữ | Tương phản |
|---|---|---|---|
| blue | `#D0E7FF` | `#153178` | 9.5 |
| indigo | `#E3EBFF` | `#31318A` | 9.1 |
| teal | `#D5F2EE` | `#1F6B62` | 5.3 |
| violet | `#EBE3FA` | `#4E2A84` | 8.5 |
| amber | `#FAF4C8` | `#7A6A0E` | 4.8 |
| rose | `#FBE4EC` | `#9B2C55` | 6.0 |
| green | `#DDF1DA` | `#2F6B36` | 5.4 |
| orange | `#FDE9D7` | `#8A4513` | 6.1 |

blue, indigo, amber trùng giá trị với `sc-surface`/`sc-primary`, `sc-info-bg`/`sc-title`, `sc-match-*` để giữ tông Figma; 5 tông còn lại là mở rộng cùng độ sáng.

## 3. Component shared (`src/components`)
Button (`primary | secondary | ghost | danger`, `sm | md`, `loading`), IconButton, Input, Textarea, Select, Checkbox, FileDrop (CV), Dialog/ConfirmDialog, Drawer, Tabs, DataTable + Pagination, Badge, StatusBadge, ScoreRing (match score), Avatar, Toast, PageHeader, EmptyState, ErrorState, LoadingSkeleton.
Icon: một bộ duy nhất (đề xuất `lucide-react` — *cần duyệt*). Không dùng emoji làm icon.

## 4. Mapping trạng thái — MỘT nguồn duy nhất
`src/components/feedback/status-badge.tsx` giữ map duy nhất:
| Nhóm | Giá trị → tone |
|---|---|
| Application | SUBMITTED info · UNDER_REVIEW warning · INTERVIEW primary · ACCEPTED success · REJECTED danger · WITHDRAWN neutral |
| Job | DRAFT neutral · PENDING warning · PUBLISHED success · REJECTED danger · CLOSED neutral |
| CV parse | UPLOADED neutral · PARSING info (spinner) · PARSED success · FAILED danger |
| User | PENDING warning · ACTIVE success · LOCKED danger |
| Company | PENDING warning · VERIFIED success · REJECTED danger |
Nhãn hiển thị tiếng Việt đặt trong cùng map. Match score là hệ khác (thang màu theo điểm), không dùng chung map status. Kết quả `STUB-NOT-OKF` hiện tag "Thử nghiệm".

## 5. Layout
- Public: header + content `max-w-6xl` + footer.
- Portal: sidebar 240px (thu gọn < 1024px, drawer < 768px) + topbar (thông báo, avatar) + nội dung `max-w-7xl`.
- Menu theo role khai báo ở `config/nav.ts`; sidebar portal HR/Admin ở `config/portal-sidebar.ts` (xem `UI_UX_DESIGN_SYSTEM.md`).

## 6. Trạng thái màn hình (bắt buộc)
Loading → skeleton đúng hình khối · Empty → icon + mô tả + CTA · Error → thông báo + nút "Thử lại" · Đang xử lý AI → badge PARSING + gợi ý "sẽ có thông báo khi xong".

## 7. Form & nội dung
Label trên input, lỗi dưới input màu danger, nút chính bên phải. Ngày `dd/MM/yyyy`, lương `VNĐ` có phân cách nghìn. Văn bản giao diện tiếng Việt.


## Thang kích thước theo Figma (2026-11-13, áp cho mọi trang)
Giữ màu, bố cục, ảnh của Figma CareerIgnite (bản nhóm) nhưng thu về cỡ của web doanh nghiệp (Figma vẽ ở 1440 px với chữ 20–35 px, quá to khi dùng thật):
- Khung nội dung `max-w-[1200px]`, lề `px-4 sm:px-6`; header cao 72 px, menu 15 px, nút 40 px (`h-10`, chữ 14 px).
- Chữ: thân 14–15 px; phụ 12–13 px; tiêu đề trang 26 px; tiêu đề khối 20 px; tiêu đề khu 28 px; hero 52 px (Dela Gothic One).
- Ô nhập/nút chính 44–48 px, bo 10 px; thẻ bo 16 px (`rounded-2xl`), viền `sc-input-line/40`, hover viền đậm + bóng nhẹ.
- Màu: nền trang trong `sc-page` #F6F9FF, chính `sc-primary` #153178, tên việc `sc-title` #31318A, thanh tiến độ `sc-bar` #234088, match `sc-success-bg`/`sc-success-text`.
- Ảnh/logo từ Figma ở `public/figma/` qua `config/figma-assets.ts` + `components/ui/figma-image.tsx` (giữ đúng crop của Figma, `scale` để thu nhỏ).
