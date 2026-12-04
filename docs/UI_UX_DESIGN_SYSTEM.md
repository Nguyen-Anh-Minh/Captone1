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

## 11. Student — Xem lại dữ liệu đọc từ CV `/student/profile/cv-review` (docs/CV_REVIEW_CONFIRM_PLAN.md)
| Vùng | Nội dung | API |
|---|---|---|
| Trạng thái | "Chưa xem lại" / "Bản nháp, chưa xác nhận" / "Đã xác nhận <ngày giờ>" | `GET /students/me/cv-review` |
| Cột trái | AI đọc được (học vấn, kinh nghiệm, chứng chỉ), chỉ đọc, để đối chiếu | như trên |
| Cột phải | Form sửa: thêm / xoá mục, trường bắt buộc có dấu *, giới hạn số mục như AI (6/10/12); "Về bản AI đọc", "Lưu nháp", "Xác nhận"; gợi ý "Dùng lại bản cũ" khi CV mới chưa có bản lưu | `PUT /students/me/cv-review` (`confirm`, `rowVersion`; 409 khi CV đổi hoặc tab khác đã lưu) |
| Hồ sơ `/student/profile` | Dải trên mục "Thông tin từ CV": đã xác nhận (xanh) hoặc "Dữ liệu do AI đọc…", link "Xem lại & sửa"; mục học vấn/kinh nghiệm/chứng chỉ hiển thị bản đã xác nhận | `GET /students/me/cv-highlights` (`confirmedAt`) |

## 12. Admin — Vận hành AI `/admin/ai-ops`
| Vùng | Nội dung | API |
|---|---|---|
| 4 thẻ sức khoẻ | AI Service (độ trễ), Đọc CV (số lượt, tỉ lệ lỗi, p50/p95 hoặc số CV kẹt), Outbox (chờ gửi, tuổi bản cũ nhất), RabbitMQ (đang chờ, DLQ); viền xanh/đỏ | `GET /admin/ai-ops?days=` (1/7/30/90, tự tải lại 30 s) |
| Đọc CV | Số theo trạng thái, p50/p95/lâu nhất từ lúc tải lên đến khi đọc xong, trạng thái tóm tắt AI | như trên |
| Việc AI chạy nền | Bộ câu đánh giá / kế hoạch học: xong, đang chạy, lỗi + 10 lỗi gần nhất | như trên |
| CV cần xử lý | 20 CV lỗi hoặc kẹt >15 phút: email SV, trạng thái, lý do (thông báo hệ thống, không phải nội dung CV), nút "Đọc lại" (FAILED / UPLOADED kẹt) | `POST /admin/ai-ops/cv-versions/:id/retry` (audit `CV_PARSE_RETRY`) |
| LLM, lỗi theo mã, hàng đợi | Lượt gọi theo mô hình, token, chi phí ghi nhận; lỗi theo loại + mã; bảng hàng đợi | như trên |
| Cấu hình chấm điểm OKF (chỉ xem) | Phiên bản OKF, ontology, trọng số tiêu chí, độ tin cậy theo nguồn bằng chứng, ngưỡng đủ dữ liệu, quy tắc độ liên quan; ghi rõ đổi cấu hình = đổi phiên bản, không chỉnh lúc chạy | `GET /admin/ai-ops/okf-config` |

## 13. HR — Chi tiết ứng viên: phân tích và lịch sử
| Vùng | Nội dung | API |
|---|---|---|
| Phân tích mức phù hợp | Cùng giải thích OKF với trang xếp hạng: điểm + khoảng tin cậy, yêu cầu bắt buộc, kỹ năng (khớp / một phần / cần xác minh / thiếu), bằng cấp-chứng chỉ, lý do, giới hạn; thứ hạng trong tin; nút sang so sánh. Ghi rõ chỉ hỗ trợ quyết định | `GET /companies/me/jobs/:jobId/ranking` (dùng chung cache với trang xếp hạng) |
| Lịch sử xử lý | Dòng thời gian đổi trạng thái kèm ghi chú HR | `GET /companies/me/applications/:id` (`history`) |

## 14. Student — Nguyện vọng và Skill Passport
| Vùng | Nội dung | API |
|---|---|---|
| Hợp nguyện vọng | Nhãn riêng cạnh điểm phù hợp (không tính vào điểm): nơi làm việc (đúng nơi / làm từ xa / khác nơi / chưa chọn), lĩnh vực (đúng / khác / chưa chọn), so với Địa điểm và Lĩnh vực trong hồ sơ. Ở gợi ý việc làm ẩn nhãn "chưa chọn" | `GET /match/recommended`, `GET /match` (`preferenceFit`) |
| Skill Passport (hồ sơ) | Bật/tắt link; chọn chia sẻ: kỹ năng CV, học vấn / kinh nghiệm / chứng chỉ (chỉ bản đã xác nhận); hiệu lực 7 / 30 / 90 ngày / đến khi tắt; "Tạo link mới" (link cũ chết ngay); báo "Link đã hết hạn" | `GET/PUT /students/me/public-profile` |
| `/p/[slug]` | Thêm mục "Thông tin từ CV do sinh viên xác nhận" (ghi rõ là tự khai) và ngày hết hạn link; link hết hạn hoặc tài khoản bị khoá/xoá → "Không mở được hồ sơ" | `GET /public/profiles/:slug` |

## 15. Bổ sung thông tin cho yêu cầu còn thiếu (tự khai)
| Vùng | Nội dung | API |
|---|---|---|
| SV — chi tiết tin, khung phù hợp | Khối thu gọn "Bổ sung thông tin cho nhà tuyển dụng (x/y đã trả lời)": từng kỹ năng thiếu / liên quan / chưa xác minh và bằng cấp chưa đạt; Tôi có / Đang học / Chưa có + ghi chú ≤300 ký tự; Lưu / Xoá. Ghi rõ "Điểm phù hợp không thay đổi" + link làm bài đánh giá | `GET/PUT/DELETE /students/me/gap-answers` |
| HR — chi tiết ứng viên, panel phân tích | "Ứng viên tự khai (chưa xác minh, không tính vào điểm)": chỉ các yêu cầu còn thiếu của tin này mà ứng viên đã trả lời | `GET /companies/me/applications/:id` (`gapAnswers`) |

## 16. HR — Lịch phỏng vấn `/employer/interviews`
| Vùng | Nội dung | API |
|---|---|---|
| Danh sách | Sắp tới / Đã qua / Đã huỷ (như cũ) | `GET /companies/me/interviews` |
| Lịch tuần | 7 cột Thứ 2 → Chủ nhật, nút tuần trước / tuần này / tuần sau, mỗi buổi: giờ bắt đầu–kết thúc, ứng viên, tin, hình thức; viền đỏ "Trùng giờ" khi 2 buổi còn hiệu lực chồng thời gian; không hiện buổi đã huỷ; bấm → hồ sơ ứng viên | như trên |


## 17. Candidate Portal — bố cục (redesign 2026-11-28, giữ nguyên phong cách cũ)

Chỉ áp dụng cho cổng ứng viên (`app/(public)`, lớp `.sc-candidate`); HR / Admin không đổi. Không đổi API, auth, DB, OKF, điểm.

| Trang | Thay đổi |
|---|---|
| Header | `CandidateNav`: 5 mục chính + menu "Thêm" (Lộ trình, Đánh giá, Trợ lý); gạch chân trượt theo mục đang mở; logo cách nav `gap-6`; dải tìm kiếm xanh chỉ còn ở `/jobs/:id` |
| Hồ sơ | Bỏ khoảng trống lớn (lỗi fragment tạo ô lưới thừa trong `cv-highlights-section`); bỏ nhãn "Chưa kiểm tra" và bộ đếm "Đã kiểm tra x/y"; kỹ năng nhóm theo danh mục từ điển; khối hoàn thiện hồ sơ thu gọn khi đủ 100% |
| CV | Stepper chỉ hiện trạng thái thật (`parseStatus`); bỏ chỉ số "Đã vào hồ sơ có level" |
| Việc làm `/jobs` | Tab Tất cả / Phù hợp với CV / Cùng lĩnh vực (`?tab=`, chỉ sinh viên); danh sách lên đầu; bộ lọc đang áp dụng xoá từng cái + "Xoá tất cả"; lọc Loại công việc (API có sẵn); tổng số tin; phân trang trên và dưới; "Độ phù hợp" + "Kỹ năng còn thiếu" gộp thành một dải trong tab Phù hợp |
| Chi tiết việc | Bỏ chuỗi cũ "(level n/5)" khi hiển thị mô tả/yêu cầu (`stripLegacyLevel`, dữ liệu gốc giữ nguyên) |
| Trang chủ | Lưới ngành cân hàng cuối (11 ngành → 6 + 5, căn giữa); một bộ icon Lucide cho mọi ngành; bỏ nhãn "TOP" nhà tuyển dụng (không có dữ liệu xếp hạng) |
| Bản đồ kỹ năng `/career` | Một bảng, mỗi kỹ năng một dòng; một nút chính ("Lưu để học" hoặc "Xem tin") + menu "…" cho Mô phỏng / Đánh giá |
| Lộ trình `/roadmap` | Nhóm thành accordion (nhóm đầu mở); tách **Độ phủ kỹ năng** (có/tổng) khỏi **Tiến độ học tự đánh dấu** |
| Đơn ứng tuyển | Tab trượt `CandidateTabs` có số đếm |
| Thông báo | Panel riêng cho sinh viên: icon theo loại, chấm chưa đọc, thời gian tương đối; câu tiếng Anh cũ hiển thị tiếng Việt (`toVietnamese`, không sửa DB); Esc đóng |

## 18. Chuyển động (Fluid motion)

Token trong `tailwind.config.ts`: `duration-instant 110ms`, `fast 160ms`, `std 220ms`, `smooth 300ms`; easing `ease-sc-out` (vào/ra), `ease-sc-std`;
animation `pop-in` (menu, popover), `fade-in` (đổi tab), `fade-up`/`page-in` (nội dung trang, danh sách so le 40 ms, tối đa 5 bước).

Quy tắc: chỉ animate `transform`/`opacity` (và `width` của thanh chỉ báo); không quá 300 ms cho tương tác; menu đóng bằng Esc và click ra ngoài;
`prefers-reduced-motion: reduce` rút mọi animation về gần 0 (khai báo trong `globals.css`, phạm vi `.sc-candidate`). Focus hiện viền 2 px #2563EB.

## 19. HR — Tài khoản HR của công ty (`/employer/company`)
| Vùng | Nội dung | API |
|---|---|---|
| Danh sách | Họ tên, email, ngày tham gia, nhãn Chủ doanh nghiệp / Đã khoá, "(bạn)"; x/10 tài khoản | `GET /companies/me/members` |
| Mời (chỉ chủ) | Họ tên + email → tạo tài khoản + gửi liên kết đặt mật khẩu; khoá form khi đủ 10 | `POST /companies/me/members` |
| Gỡ (chỉ chủ, không gỡ chủ) | Hộp xác nhận nêu rõ: tài khoản bị khoá và đăng xuất ngay, dữ liệu công ty giữ nguyên | `DELETE /companies/me/members/:userId` |
| Hồ sơ công ty | Thành viên (không phải chủ) xem được nhưng không có nút Lưu | `GET/PUT /companies/me` (`myRole`) |
