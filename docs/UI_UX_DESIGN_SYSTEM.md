# UI_UX_DESIGN_SYSTEM.md — Portal HR & Admin

> Tầng giao diện **portal** (HR, sau này Admin) dựng trên design system hiện có. Token, màu, thang chữ và component gốc
> vẫn là `DESIGN_SYSTEM.md` (mục 2, 4, 5 và "Thang kích thước theo Figma"); file này chỉ ghi phần dùng chung của portal
> và quy tắc màn hình HR. Không thêm thư viện mới: Next.js 14, Tailwind, lucide-react, recharts (đã có trong `package.json`).
> Cổng Sinh viên giữ nguyên.

## 1. Nguyên tắc
- Một ngôn ngữ thiết kế cho cả ba cổng: logo `BrandLogo`, xanh `sc-primary` #153178 trên nền `sc-page` #F6F9FF, chữ tiếng Việt.
- Chỉ hiện chức năng **đã có API**. Không vẽ menu/ô số liệu cho tính năng chưa có backend (Talent pool, Assessment,
  Báo cáo, Cài đặt…) — thêm khi backend xong.
- Số liệu trên màn hình là số thật từ API; không có số minh hoạ.
- AI chỉ hỗ trợ: mọi chỗ hiện điểm AI phải có nhãn "chỉ để tham khảo" và không có hành động tự động theo điểm.

## 2. Token dùng trong portal (trích từ `tailwind.config.ts`)
| Vai trò | Token | Giá trị |
|---|---|---|
| Sidebar nền, nút chính | `sc-primary` / `sc-primary-hover` | #153178 / #0C2973 |
| Nền trang | `sc-page` | #F6F9FF |
| Nền nhấn nhẹ, ô active | `sc-surface`, `sc-info-bg` | #D0E7FF, #E3EBFF |
| Viền | `sc-line`, `sc-input-line/40` | #E0E0E0, #31318A 40 % |
| Chữ phụ | `sc-muted` | #6F779C |
| Thành công / lỗi / cảnh báo | `sc-success-*`, `sc-error-bg` + `sc-danger-text`, `sc-match-*` | xem DESIGN_SYSTEM §2 |
| Avatar chữ viết tắt | `sc-tone-*` qua `toneOf(name)` | 8 tông, không mang nghĩa trạng thái |
| Điểm AI | `scoreTone(score)` | ≥ 70 xanh lá · ≥ 40 vàng · còn lại xám |

Bo góc: thẻ `rounded-2xl` (16 px), nút/ô nhập 10 px. Chữ: tiêu đề trang 26 px, khối 16–18 px, thân 13–14 px.
Chuyển động duy nhất: `animate-fade-up` khi đổi bước/mở chi tiết.

## 3. Khung portal — `components/sc/portal-shell.tsx` (`ScPortalShell`)
- **Sidebar** 240 px, nền `sc-primary`, nhóm theo nghiệp vụ (`config/portal-sidebar.ts`: `SidebarGroup[]`).
  - Mục active: nền trắng, chữ `sc-primary`; khớp đường dẫn con trừ mục `exact`.
  - Thu gọn còn 76 px (icon + tooltip), lưu ở `localStorage` `sc.sidebar.collapsed`.
  - 768–1023 px: luôn dạng thu gọn; < 768 px: drawer (DESIGN_SYSTEM §5).
- **Topbar** 72 px: breadcrumb (icon Trang chủ → nhóm → trang; mẫu động trong `EMPLOYER_CRUMBS`), khe `actions`
  (chuông thông báo), menu tài khoản (tên công ty/người dùng, vai trò, Trang chủ, Đăng xuất; đóng bằng Esc/click ngoài).
- Nội dung: `ScPage` (`max-w-[1200px]`); trang dạng bảng/Kanban dùng `max-w-none lg:px-8`.

## 4. Mẫu màn hình
| Mẫu | Component | Bắt buộc |
|---|---|---|
| Tiêu đề trang | `ScPageTitle` (title, description, actions) | 1 hành động chính bên phải |
| Ô số liệu | thẻ link tới danh sách đã lọc | số thật, nhãn ngắn, icon tông riêng |
| Bảng dữ liệu | `<table>` trong `ScCard`, header `bg-sc-page` chữ hoa 12 px | tìm kiếm, lọc, sắp xếp, phân trang, cột thao tác |
| Kanban | cột theo trạng thái thật của Core | chỉ thả vào cột `allowedTransitions` cho phép |
| Wizard | stepper bấm được (chỉ tới bước đã qua) + thẻ tóm tắt bên phải | kiểm lỗi theo bước, lưu nháp, xem trước |
| Xác nhận | `Dialog` / `ConfirmDialog` | mọi thao tác đổi trạng thái hoặc đóng tin |
| Trạng thái | `LoadingSkeleton`, `EmptyState`, `ErrorState` (nút Thử lại) | cả ba cho mọi danh sách |
| Thông báo nhanh | `useToast()` | thành công / lỗi từ API (thông điệp tiếng Việt) |

## 5. Màn hình HR (MASTER PROMPT §7)
| Route | Nội dung | API |
|---|---|---|
| `/employer` | Dashboard: hero công ty, chọn kỳ 7/30/90 ngày, 6 ô KPI, biểu đồ hồ sơ theo ngày (recharts), phễu tuyển dụng, tin gần đây, ứng viên nổi bật, lịch sắp tới, hoạt động | `GET /companies/me/dashboard?days=` |
| `/employer/jobs` | Bảng tin: tìm, lọc trạng thái, sắp xếp (mới, nhiều hồ sơ, phù hợp, hạn, tên), 10 dòng/trang; xem, ứng viên, sửa, nhân bản, đóng | `GET /companies/me/jobs`, `POST …/:id/close` |
| `/employer/jobs/new[?from=id]`, `/employer/jobs/:id/edit` | Wizard 7 bước (xem §6) | `POST`/`PUT /companies/me/jobs`, `POST /companies/me/jobs/analyze` |
| `/employer/applicants[?jobId&status]` | ATS: Kanban 5 cột + bảng, tìm kiếm, lọc tin/giai đoạn, sắp xếp; đổi trạng thái có ghi chú | `GET /companies/me/applications`, `PATCH /applications/:id/status` |
| `/employer/ranking?jobId` | AI xếp hạng: một điểm phù hợp, yêu cầu bắt buộc, kỹ năng 3 nhóm màu, bằng cấp/giấy phép; nhóm "chưa đủ dữ liệu" và "AI chưa chấm được"; so sánh tối đa 3 | `GET /companies/me/jobs/:id/ranking` |
| `/employer/interviews` | Lịch phỏng vấn: Sắp tới / Đã qua / Đã huỷ | `GET /companies/me/interviews` |
| `/employer/talent` | Tìm theo từ khóa đa ngành (4 nhóm: trực tiếp / liên quan / chuyển đổi / chưa đủ dữ liệu) + xếp hạng theo tin | `GET /companies/me/talent/search?q=`, `GET /companies/me/jobs/:id/talent` |
| `/employer/company`, `/employer/applicants/:id` | giữ màn hình đã có, nằm trong khung mới | như FEATURE_MAP |

## 6. Wizard tin tuyển dụng
1. Thông tin công việc · 2. Mô tả và trách nhiệm · 3. Yêu cầu chuyên môn · 4. Kỹ năng bắt buộc và ưu tiên ·
5. Bằng cấp, chứng chỉ, giấy phép · 6. Lương và phúc lợi · 7. Xem trước và gửi duyệt.
- Bước 4: chọn kỹ năng trong danh mục, nút Bắt buộc/Ưu tiên; "Phân tích bằng AI" chỉ gợi ý, HR bấm thêm. **Không hiện level** (ADDENDUM §9, quyết định 2026-11-27); `min_proficiency` đã lưu ở tin cũ được giữ nguyên.
- Bước 5: `job_qualifications` (migration 0030) — Bằng cấp chọn từ 5 bậc (tối đa 1), Chuyên ngành/Chứng chỉ/Giấy phép nhập chữ; mỗi dòng Bắt buộc/Ưu tiên; tối đa 15.
- Kiểm lỗi dùng chung `validateJob`; "Tiếp tục" chặn khi bước hiện tại lỗi, "Gửi duyệt" nhảy về bước lỗi đầu tiên.
- Nháp: chỉ tin mới, lưu `localStorage` `sc.employer.jobDraft` trên trình duyệt đó (Core chưa có luồng nháp); xoá khi gửi thành công.
- Nhân bản: `?from=<id>` chép nội dung, không chép trạng thái/ngày/ứng viên; tên thêm "(bản sao)".

## 7. Quy tắc ATS và AI
- Cột = trạng thái Core `SUBMITTED, UNDER_REVIEW, INTERVIEW, ACCEPTED, REJECTED` (BUSINESS_RULES §5); không thêm giai đoạn chỉ có ở giao diện.
- Kéo thả HTML5 (không thư viện): cột không hợp lệ mờ đi và không nhận thả; mỗi lần chuyển đều qua hộp xác nhận + ghi chú (lưu vào lịch sử).
- Từ chối là trạng thái cuối và huỷ lịch phỏng vấn đang chờ — hộp xác nhận nói rõ.
- Không có nút "loại hàng loạt theo điểm", không tự chuyển trạng thái theo AI.
- Điểm AI hiển thị **một số** `xx% phù hợp`; dữ liệu `INSUFFICIENT` thì hiện "Chưa đủ dữ liệu", không hiện số.

## 8. Hiển thị matching thống nhất (ADDENDUM §9, áp cho sinh viên và HR)
- Component duy nhất `components/sc/match-explanation.tsx`: `ScMatchScore`, `ScSkillGroups`, `ScQualificationList`, `ScEligibilityBadge`, `ScSkillCounts`.
- Xanh **Kỹ năng phù hợp** (trùng tên hoặc tên gọi khác) · vàng **Kỹ năng liên quan** (liên quan / chuyển đổi / có nhưng cần bổ sung) · đỏ **Còn thiếu trong hồ sơ**. Ánh xạ từ trạng thái engine chỉ nằm ở `skillTone()`.
- Không hiện: level 1–5, khoảng điểm, độ bao phủ bằng chứng, "cách tính điểm", thuật ngữ OKF. CV chưa phân tích xong thì không tô đỏ và không có điểm.
- Bằng cấp / chứng chỉ / giấy phép hiện riêng: Đáp ứng / Chưa đáp ứng / Cần bổ sung thông tin.

## 9. Admin Control Center (MASTER PROMPT 2026-11-28, Milestone 1)
Cùng `ScPortalShell` với HR; menu `ADMIN_SIDEBAR` (`config/portal-sidebar.ts`) chỉ gồm màn hình đã có API.

| Route | Nội dung | API |
|---|---|---|
| `/admin` | Chọn kỳ 7/30/90 ngày; 12 ô số liệu (link tới danh sách đã lọc khi có); biểu đồ người dùng + đơn theo ngày; "Việc cần xử lý" (DN/tin/tài khoản chờ duyệt, CV lỗi, DLQ); phân bố ngành; đơn theo trạng thái; hoạt động quản trị gần đây; AI 7 ngày; định nghĩa chỉ số | `GET /admin/stats?days=`, `/admin/queues`, `/admin/ai-logs` |
| `/admin/users[?role&status&create=1]` | Bảng: tìm tên/email, lọc vai trò/trạng thái (kể cả **Đã xoá**)/ngày tạo, sắp xếp tên/ngày tạo/đăng nhập, 10/20/50 dòng; chọn ≤ 50 dòng → khoá/mở khoá/xoá/khôi phục; menu từng dòng; ngăn chi tiết (số CV/đơn/tin, phiên còn hiệu lực, lịch sử); hộp tạo/sửa; xuất CSV | `GET/POST /admin/users`, `GET/PATCH/DELETE /admin/users/:id`, `POST …/:id/{lock,unlock,approve,restore,password-reset}`, `POST /admin/users/bulk`, `GET /admin/users/export` |
| `/admin/audit-logs` | Nhật ký chỉ đọc: lọc thao tác/đối tượng/kết quả/ngày, phân trang | `GET /admin/audit-logs`, `…/actions` |
| `/admin/companies[?status&id]` | Tab theo trạng thái (chờ duyệt / chờ bổ sung / đã xác minh / từ chối / tạm ngưng) kèm số lượng, tìm, sắp xếp; ngăn chi tiết: hồ sơ, tài khoản HR, tin, lịch sử; duyệt / từ chối / yêu cầu bổ sung / tạm ngưng / mở lại (bắt buộc lý do) | `GET /admin/companies`, `/:id`, `POST …/:id/{request-info,suspend,unsuspend}`, `PATCH …/:id/verification` |
| `/admin/jobs[?status&companyId&id]` | Mọi tin: tìm, lọc trạng thái (kể cả hết hạn), ngành, trùng lặp; cờ kiểm tra nội dung; ngăn chi tiết; duyệt / từ chối / đóng / mở lại có kiểm tra phiên bản (409 nếu HR vừa sửa); CSV | `GET /admin/jobs`, `/:id`, `/export`, `POST …/:id/{approve,reject,close,reopen}` |
| `/admin/moderation`, `/admin/assessment-banks`, `/admin/knowledge` | màn hình có sẵn, đặt trong khung mới | như FEATURE_MAP |

Quy tắc: không có nút cho thao tác Core luôn từ chối (tự khoá/xoá mình, đổi vai trò Nhà tuyển dụng); Admin không bao giờ thấy hay đặt mật khẩu (chỉ gửi liên kết 1 giờ); mọi thao tác đổi trạng thái qua hộp xác nhận, khoá bắt buộc lý do.

## 10. Student — Bản đồ nghề nghiệp `/career` (MASTER PROMPT §14, §15, §17)
| Tab | Nội dung | API |
|---|---|---|
| Career DNA | Ngành chính, chọn ngành; lĩnh vực → chuyên môn/nhóm nghề: kỹ năng đã có (xanh), còn thiếu theo số tin (đỏ), số tin đang mở; kỹ năng dùng chung; chưa phân loại. Không có % năng lực, level hay đánh giá tính cách | `GET /students/me/career/dna` |
| Hướng nghề nghiệp (Mobility Map) | Trực tiếp / liên quan (ngành chính) / chuyển đổi (ngành khác qua kỹ năng dùng chung hoặc IMPLIES/SIMILAR): đã có x/y kỹ năng, kỹ năng liên quan (vàng), cần học theo số tin, số tin đang mở, cảnh báo tin cần giấy phép hành nghề; không hứa đủ điều kiện | `GET /students/me/career/mobility` |
| Cơ hội kỹ năng (Radar) | Lọc ngành (mặc định theo CV), địa điểm, chỉ kỹ năng còn thiếu; mỗi kỹ năng: số tin / %, bắt buộc / ưu tiên, số doanh nghiệp, đã có / còn thiếu / đang học / nền tảng; Xem tin, Mô phỏng, Lưu để học, Đánh giá. Ghi rõ là dữ liệu của Smart Career (có demo), chưa có xu hướng theo thời gian | `GET /students/me/career/radar`, `GET /students/me/roadmap/skills/:id/jobs`, `PUT …/progress` |
| Mô phỏng nghề nghiệp | Chọn tin mục tiêu (gợi ý + cùng lĩnh vực, hoặc từ trang chi tiết tin), ≤ 10 kỹ năng từ danh mục; kết quả trước/sau, yêu cầu đáp ứng thêm, còn thiếu, điều kiện bắt buộc vẫn chưa đạt. Nhãn "giả định" | `POST /match/simulate` |
