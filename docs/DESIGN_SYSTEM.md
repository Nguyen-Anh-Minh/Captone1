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
- Menu theo role khai báo ở `config/nav.ts`.

## 6. Trạng thái màn hình (bắt buộc)
Loading → skeleton đúng hình khối · Empty → icon + mô tả + CTA · Error → thông báo + nút "Thử lại" · Đang xử lý AI → badge PARSING + gợi ý "sẽ có thông báo khi xong".

## 7. Form & nội dung
Label trên input, lỗi dưới input màu danger, nút chính bên phải. Ngày `dd/MM/yyyy`, lương `VNĐ` có phân cách nghìn. Văn bản giao diện tiếng Việt.
