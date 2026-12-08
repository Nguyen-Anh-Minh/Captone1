# HR (employer) portal audit — 2026-12-06 (M6)

Phạm vi: `/employer/*`, API vai trò BUSINESS (24 route: `companies/me/*`, `PATCH applications/:id/status`). Nguồn: mã
nguồn hiện tại, E2E 2026-11-27 (33/33), kiểm tra nhiều HR (s19, 2026-12-01) và lượt test case 2026-12-03.

## 1. Bản đồ chức năng

| Khu vực | Trang | Trạng thái |
|---|---|---|
| Dashboard | `/employer` (`companies/me/dashboard`) | Có |
| Tin tuyển dụng | `/employer/jobs`, `/employer/jobs/new` (7 bước, bước 5 = bằng cấp/chứng chỉ/giấy phép có cấu trúc), `/employer/jobs/:id/edit` | Có; tin mới/sửa nội dung → chờ Admin duyệt |
| Ứng viên (ATS) | `/employer/applicants` (Kanban + bảng), `/employer/applicants/:id` (phân tích OKF + lịch sử trạng thái) | Có; mỗi lần đổi trạng thái ghi `application_status_history` (ai, khi nào, ghi chú) |
| Xếp hạng AI | `/employer/ranking` | Có; nhóm "chưa đủ dữ liệu để xếp hạng" tách riêng, không xếp chung |
| So sánh ứng viên | trong xếp hạng / tìm ứng viên | Có; bảng tiêu chí lấy **hợp** các tiêu chí của mọi ứng viên |
| Tìm ứng viên | `/employer/talent` | Có; chỉ sinh viên bật "cho phép nhà tuyển dụng tìm", danh tính ẩn tới khi được mời và đồng ý |
| Phỏng vấn | `/employer/interviews` (lịch tuần, cảnh báo trùng giờ) | Có |
| Công ty & thành viên | `/employer/company` | Có; tối đa 10 HR/công ty (0038) |

## 2. Phát hiện

| ID | Nội dung | Mức | Trạng thái |
|---|---|---|---|
| HR-01 | Điểm HR thấy = điểm sinh viên thấy (cùng kết quả OKF lưu trong `match_results`) | — | OK (E2E 11-27) |
| HR-02 | Doanh nghiệp A không xem được ứng viên/đơn của doanh nghiệp B | — | OK (E2E 11-27: 403) |
| HR-03 | Chỉ OWNER được sửa hồ sơ công ty, mời, gỡ thành viên; không gỡ được OWNER; không tự gỡ mình | — | OK trong mã (`companies.service.ts:45`, `company-members.service.ts:44,73,78`); thử thật s19: mời 2/10, gỡ 1 (tài khoản bị khoá), mời trùng 409, tự gỡ 400 |
| HR-04 | Các ca TC-UM-38 (mời người thứ 11), TC-UM-39 (MEMBER sửa hồ sơ công ty → 403), TC-AP-26 (MEMBER thấy cùng ứng viên) chưa chạy trên web | Low | OPEN — "Not run" trong file test; mã có kiểm tra, chưa có bằng chứng chạy thật |
| HR-05 | Mở CV ứng viên được ghi `cv_access_logs`; sinh viên xem được ai đã mở CV | — | OK |
| HR-06 | AI chỉ gợi ý; không có thao tác tự loại ứng viên; giao diện ghi rõ "chỉ hỗ trợ quyết định" | — | OK |
| HR-07 | Bản nháp tin chỉ lưu trong trình duyệt, không mở được ở máy khác (TC-JB-17 Fail) | Low | FIXED 2026-12-06 (s30, chờ build): bảng `job_drafts` (0039), `GET/PUT/DELETE /companies/me/job-draft`, mỗi HR một bản nháp, tiếp tục đúng bước đã dừng; nháp cũ trên trình duyệt vẫn được đề nghị một lần |
| HR-08 | Mô tả tin nhắc tới chứng chỉ nhưng không khai báo có cấu trúc → tiêu chí chứng chỉ "cần xác minh", không chấm điểm, không mặc định là đạt | — | OK (okf-2) |
| HR-09 | CV ghi "chưa có chứng chỉ X" trước đây vẫn được tính là có X | Medium | FIXED 2026-12-06 (okf-2.1.0, `tests/test_okf_v2.py::test_negated_certificate_is_not_counted`) |
| HR-10 | Thay đổi quy tắc chấm (kinh nghiệm liên quan) nhưng phiên bản OKF giữ `okf-2.0.0` → kết quả cũ trong Redis có thể chưa tính lại | Medium | FIXED 2026-12-06: `okf-2.1.0`; phiên bản nằm trong khoá cache (`matching.py _model_key`) nên kết quả được tính lại ở lần xem kế tiếp |
| HR-11 | Không có màn hình nhật ký riêng cho thao tác HR; truy vết qua `application_status_history` + `cv_access_logs` | Low | ACCEPTED |

## 3. Việc còn lại (ngoài M1–M11)

Chạy 3 ca "Not run" khi có tài khoản MEMBER đã đặt mật khẩu (HR-04).
