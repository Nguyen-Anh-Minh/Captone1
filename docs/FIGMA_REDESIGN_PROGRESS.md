# Candidate Portal redesign — checkpoint (MASTER PROMPT "Figma-first", 2026-12-01)

Read this first after an interruption; do not redo what is marked done and verified.

## Hướng đã chốt
**Cập nhật 2026-12-01 20:33:** PO bỏ ràng buộc Figma (không xuất được). Gốc thiết kế = giao diện hiện tại của web (đã dựng từ Figma trước đây) + chuẩn các trang tuyển dụng lớn.

Hướng **C** (PO chọn 2026-12-01): bám ngôn ngữ thiết kế Figma CareerIgnite (bản của nhóm) cho trang Figma có; trang Figma
không có thì nâng theo chuẩn các trang tuyển dụng lớn, cùng một design system. Giữ thương hiệu SMART CAREER, màu navy.

## Blockers
| Blocker | Chi tiết | Cách gỡ |
|---|---|---|
| Figma MCP không đọc được file | Tài khoản kết nối `noobhehe0211@gmail.com`, ghế View, gói Starter: "you don't have edit access to this file". Gói Starter/ghế View còn bị giới hạn số lần gọi MCP mỗi tháng | PO xuất PNG 2x các frame ứng viên và gửi vào chat (đang chờ) |
| Không đo được token Figma | Chưa có màu/font/spacing chính xác từ Figma | Đo từ ảnh PNG khi có; tạm dùng token đang có trong `tailwind.config.ts` (đã lấy từ Figma trước đây) |

Ghi chú: web hiện tại đã dựng từ chính file Figma này (`config/figma-assets.ts`: ảnh nền, logo, icon ngành, nhãn TOP).

## Figma frames đã phân tích
Chưa (chờ PNG). Nhìn thấy qua trình duyệt: frame "Chào bạn" chọn vai trò (node 4105:1166) trên nền trang chủ.

## Trang
| Route | Figma có? | Trạng thái |
|---|---|---|
| `/jobs` | Có ("5. Việc làm") | Code xong (s24): bộ lọc trái (ngành, loại việc, radio có số tin), danh sách 1 cột, thẻ mới, phân trang có số, 10 tin/trang. Chờ build + ảnh + đối chiếu PNG |
| `/jobs/[id]` | Có | Code xong (s24): 4 ô thông tin chính, nút Ứng tuyển/Lưu, thẻ công ty lên đầu cột phải, thanh ứng tuyển cố định trên mobile. Chờ build |
| Tab "Phù hợp với CV"/"Cùng lĩnh vực" | Không | Code xong (s24): vòng điểm OKF, 1 dòng trạng thái yêu cầu bắt buộc, "Còn thiếu: …" (tối đa 3), bỏ thanh tiến độ trùng và viền thừa |
| `/student/profile` + `/student/cv` + `/student/profile/cv-review` | Có (Hồ sơ CV) | s24: gộp thành "Hồ sơ & CV" — menu chỉ còn "Hồ sơ", thanh tab Tổng quan / CV của tôi / Kinh nghiệm & học vấn / Kỹ năng / Quyền riêng tư; route giữ nguyên. Sửa lỗi kinh nghiệm bị tách từng dòng (`utils/cv-lines.ts`, 4 test) |
| `/` | Có | s20 (lưới ngành, icon) |
| `/student` (tổng quan) | Không | s25: dải chào navy + 2 hành động nhanh, 3 ô số liệu có mũi tên, khung "Việc phù hợp nhất" (vòng %), "Việc làm mới đăng" (lương gọn), "Kỹ năng nên học tiếp" (1 thanh tiến độ, bỏ nhãn trùng), đơn gần đây |
| `/applications` | Có (Đơn ứng tuyển) | s25: bỏ 4 ô thống kê trùng số trên tab, bỏ thẻ lồng thẻ, thẻ đơn mới (logo 56, lương gọn, hành động cuối thẻ) |
| `/career` (Career DNA) | Không | s25: thẻ nhóm nền xám nhạt, đếm có/tổng + thanh, chip trung tính cho kỹ năng thiếu |
| `/career`, `/roadmap`, `/assessments`, `/assistant`, `/skill-trends`, `/p/[slug]`, `/student` | Không | Chưa làm (Design Extension) |

## Design tokens
Dùng token hiện có (navy `sc-primary`, `sc-info-bg`…), chữ trung tính `slate-*`, bo góc thẻ 16 px, bóng `shadow-subtle` → `shadow-card` khi hover,
motion token §18 trong `UI_UX_DESIGN_SYSTEM.md`. Chưa đối chiếu với Figma (blocker).

## Kiểm thử
- Frontend unit test: chạy `npm test` (node:test) — xem kết quả trong log build.
- Ảnh trước: `docs/ui-audit/before/` (01-profile-1366). Ảnh sau: chưa.

## Next steps
0. s24 đã build + deploy 20:32 và chụp: `/jobs` (sửa tràn khung bộ lọc: `fieldset min-w-0`), `/jobs/[id]`, `/student/profile` (kinh nghiệm gom 10 dòng → 1 việc) — đạt.
1. Build + deploy s25, chụp `/jobs`, `/jobs/[id]`, `/student/profile`, `/student/cv` ở 1366 và 375.
2. Nhận PNG Figma → đối chiếu từng trang, ghi khác biệt.
3. Design Extension: `/career`, `/roadmap`, `/assessments`, `/assistant`, `/applications`.

## Phản hồi PO 2026-12-01 20:43 (s26)
- Hồ sơ: KHÔNG dùng thanh tab trong trang. Menu đầu trang có một mục **"Hồ sơ & CV"**, rê chuột / bấm / phím ↓ mở menu con **Hồ sơ** (`/student/profile`) và **CV** (`/student/cv`). Đã xoá `profile-workspace-nav.tsx`.
- Việc làm: PO không muốn bố cục bộ lọc trái + danh sách 1 cột (s24). **Đã khôi phục** `job-search.tsx`, `job-card.tsx`, `recommended-jobs.tsx` về bản commit `b161a89`, rồi chỉ tinh chỉnh trong bố cục gốc:
  thanh lọc gom vào một khung (sắp xếp, loại việc, bộ lọc đang áp dụng, phân trang + một hàng nhóm ngành cuộn ngang có "Tất cả ngành" và số tin);
  khoảng cách 2 cột thẻ 40 → 16 px; thẻ: cả thẻ bấm được, khung logo cố định, lương gọn ("22 – 34,5 triệu", đủ số khi rê chuột), nút lưu có vùng bấm rõ.
- Chi tiết việc: PO chọn bản trước → khôi phục `job-detail-view.tsx` về commit `b161a89` (s27).
- Form "Xem lại dữ liệu CV": khi chưa có bản lưu, kinh nghiệm điền sẵn đã được gom dòng (cùng `utils/cv-lines.ts`).

## Đợt hoàn thiện 2026-12-06 (s28)
Đo tràn ngang tự động (iframe 375 / 768 / 1366 px, 14 trang ứng viên, bỏ qua lớp `overflow-x-clip` của khung ngoài):
- Lỗi duy nhất: `/jobs?tab=match` ở 375 px, danh sách "Việc phù hợp" tràn tới 521 px (lưới `grid` không đặt cột, tiêu đề dài nới rộng ô). Sửa: `grid-cols-1` + `min-w-0`; thêm `grid-cols-1` cho 11 lưới cùng kiểu ở trang ứng viên.
- Các trang còn lại: không phần tử nào vượt khung ở 375 / 768 / 1366 px.

Design Extension (trang Figma không có):
| Trang | Thay đổi |
|---|---|
| `/assessments` | Khối tổng quan (vòng %, 2 ô số), danh sách kỹ năng trong một thẻ (bỏ vòng số thứ tự), nút chính "Làm bài" / phụ "Làm lại", lịch sử dạng danh sách có nhãn kết quả màu |
| `/assistant` | Giữ bố cục Figma; đầu khung chat có avatar trợ lý, bong bóng có avatar, hiệu ứng "đang trả lời" 3 chấm (tắt khi reduced-motion), gợi ý nhanh dạng danh sách nút |
| `/career` › Hướng nghề nghiệp | Cùng kiểu thẻ Career DNA: nền xám nhạt, "đã có/tổng" + thanh, chip trung tính, cảnh báo giấy phép màu hổ phách, 2 nút hành động |
| `/career` (thanh tab) | Cuộn ngang trên điện thoại thay vì xuống 2 dòng |
| `/skill-trends` | Trước đây hiển thị số liệu cứng trong code (nhu cầu %, tăng trưởng, lương) không lấy từ hệ thống → chuyển hướng `/career?tab=radar` (dữ liệu thật từ tin đang mở). Không có menu nào dẫn tới trang cũ |
| `/p/[slug]` | Tiêu đề mục cùng kiểu chữ trung tính |

Bàn phím: `components/sc/use-menu-keys.ts` cho menu tài khoản (ứng viên), "Thêm", "Hồ sơ & CV": mở bằng ↓/Enter, ↑/↓ chuyển mục, Home/End, Esc đóng và trả focus về nút, Tab đóng. Menu "Hồ sơ & CV" mở bằng rê chuột không giành focus.
