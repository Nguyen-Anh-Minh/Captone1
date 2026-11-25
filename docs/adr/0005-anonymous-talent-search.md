# ADR-0005: Tìm ứng viên ẩn danh, đồng ý trước

**Bối cảnh.** Nhà tuyển dụng cần tìm ứng viên chủ động; dữ liệu CV là dữ liệu cá nhân (Luật 91/2025/QH15).

**Quyết định.** Chỉ sinh viên tự bật `discoverable` mới vào tập tìm kiếm. Nhà tuyển dụng thấy mã `sha256(studentId:jobId)` rút gọn — khác nhau giữa các tin nên không ghép được danh sách — cùng điểm OKF, độ tin cậy và kỹ năng khớp/thiếu; không bao giờ thấy file CV. Tên/email chỉ hiện khi sinh viên nhận lời mời hoặc tự ứng tuyển.

**Hệ quả.** Hiện chấm tuần tự tối đa 300 CV mỗi lần mở trang, nhanh nhờ cache match khi dữ liệu không đổi. Quy mô lớn cần tính trước bằng sự kiện (`cv.parsed`, đổi level, `job.published`) — chưa làm.
