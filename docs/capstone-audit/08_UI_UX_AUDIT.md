# 08 — Frontend & UI/UX Audit (Phase 8)

Phạm vi kiểm thật: giao diện ứng viên (các vòng s20–s30, kiểm tràn ngang 375/768/1366 px ngày 2026-12-06 trước s28),
một số màn HR/Admin trong lượt test case 12/03 và kiểm hôm nay. Ảnh thật (không có dữ liệu cá nhân) trong `evidence/`.
Màn HR và Admin **chưa được audit UI riêng** (bố cục, mobile, accessibility) → NOT VERIFIED.

## 1. Phát hiện

| ID | Nội dung | Bằng chứng | Mức | Trạng thái |
|---|---|---|---|---|
| UI-01 | Danh sách gợi ý tràn ngang ở 375 px (521 px) | kiểm iframe 2026-12-06 | Medium | FIXED s28 |
| UI-02 | `/skill-trends` hiển thị số liệu cứng như số thật | `app/(public)/skill-trends/page.tsx` cũ | High (sai sự thật) | FIXED s28 (chuyển hướng `/career?tab=radar`) |
| UI-03 | Mock còn trong repo: `SAMPLE_CV_REPORT` (điểm 84, tên mẫu) + component `CvReport` **không được trang nào dùng** | `features/cvs/api/cvs-api.ts:121-140`, `features/cvs/components/cv-report.tsx` (grep không thấy nơi render) | Low | OPEN — xoá hoặc ghi rõ là mã chết; hội đồng đọc code có thể hỏi |
| UI-04 | Nút đăng nhập Google/Facebook hiển thị nhưng ghi "Chưa hỗ trợ" | `/login` | Low | ACCEPTED (trung thực); có thể ẩn để gọn |
| UI-05 | Menu "Việc làm", "Hồ sơ & CV", "Thêm", tài khoản: bàn phím (mũi tên, Home/End, Esc) | `components/sc/use-menu-keys.ts` | — | IMPLEMENTED — NOT VERIFIED bằng tay sau s30 |
| UI-06 | Thẻ việc phù hợp CV màu vàng + ★, khối "Nổi bật cho bạn" | `evidence/2026-12-06_jobs_featured-for-cv.jpg` | — | VERIFIED (desktop); 375 px NOT VERIFIED |
| UI-07 | Trạng thái tải / rỗng / lỗi: có `LoadingSkeleton`, `ErrorState` (có nút thử lại), câu rỗng hướng dẫn hành động | đọc code các trang chính | — | VERIFIED (code) |
| UI-08 | Ẩn nút theo vai trò chỉ là giao diện; quyền thật ở Core | `middleware.ts` + `AuthGuard` | — | VERIFIED |
| UI-09 | Màu điểm: xanh chỉ khi đạt; "chưa đủ dữ liệu" không vẽ thanh tạm tính | `match-explanation.tsx`, `recommended-jobs.tsx` | — | VERIFIED (code) |
| UI-10 | Tương phản chữ trên nền vàng (amber-900 trên amber-100) | thiết kế s30 | — | Có khả năng cao ≥ 4,5:1; chưa đo bằng công cụ |
| UI-11 | Lighthouse (mục tiêu ≥ 85 trong `PHAN_CONG.md`) | — | — | NOT VERIFIED (chưa có báo cáo) |

## 2. Ảnh dùng cho PowerPoint

Chỉ dùng ảnh chụp giao diện thật, tài khoản demo, không có email/token. Hiện có: trang Việc làm (khối nổi bật),
Admin "Danh mục model AI". Cần chụp thêm theo hành trình demo (`19_DEMO_READINESS_CHECKLIST.md`): đăng ký → hồ sơ → tải
CV → giải thích điểm → ứng tuyển → HR xếp hạng → Admin vận hành AI. **Không** chụp màn có CV của tài khoản demo sinh
viên (CV trông như thật) — tải CV hư cấu vào một tài khoản sinh viên mới cho phần demo.
