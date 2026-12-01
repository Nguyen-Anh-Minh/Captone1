# Candidate Portal UI audit (2026-11-28)

Ảnh trước/sau lưu ở `before/` và `after/` (khung 1366×800, tài khoản demo `student@sscip.local`, CV giả lập — không có dữ liệu cá nhân thật).

| # | Vấn đề (trước) | Mức | Trạng thái |
|---|---|---|---|
| 1 | Hồ sơ: cột trái trống lớn, hai cột lệch (fragment thừa trong lưới) | Cao | Đã sửa |
| 2 | Header: logo dính "Việc làm", 8 mục nav chen nhau, dải xanh thừa trên mọi trang | Cao | Đã sửa |
| 3 | Yêu cầu việc làm còn chuỗi "(level n/5)" cũ | Trung bình | Đã sửa (chỉ khi hiển thị) |
| 4 | Hồ sơ: nhãn "Chưa kiểm tra" ở mọi kỹ năng, bộ đếm "Đã kiểm tra x/y" | Trung bình | Đã bỏ (chức năng đánh giá giữ nguyên) |
| 5 | `/jobs` dài 2.666 px, danh sách nằm giữa, hai khối phân tích lớn ở cuối | Trung bình | Đã tách tab |
| 6 | Thông báo cũ bằng tiếng Anh | Trung bình | Backend ghi tiếng Việt; giao diện dịch câu cũ |
| 7 | Bản đồ kỹ năng: 4 nút viền ngang hàng mỗi kỹ năng | Thấp | Đã phân cấp |
| 8 | Lưới ngành: Logistics một mình ở hàng cuối | Thấp | Đã cân hàng |
| 9 | Lộ trình: danh sách dài, độ phủ và tiến độ học lẫn nhau | Thấp | Accordion + tách số |

Chưa làm / cần kiểm tra trên máy thật: kiểm tra responsive 320–1920 px sau khi build, ảnh "after", điều hướng bàn phím trong menu tài khoản (mới có Esc, chưa có phím mũi tên).
