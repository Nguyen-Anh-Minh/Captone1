# IMPORT_PLAN

Chủ dự án đã chọn import vào DB dev bằng migration. Kế hoạch đi theo đúng cơ chế đang dùng cho 0006 và 0023 (TypeORM migration), không viết thêm script import riêng.

| Bước trong prompt | Cách làm |
|---|---|
| 1–2. Đọc schema thật, kiểm tra tương thích | `DATABASE_SCHEMA_ANALYSIS.md`. `validate300.py` đọc danh sách kỹ năng trực tiếp từ các file migration. |
| 3. Validate JSON | `validate300.py`: 28 kiểm tra, có kiểm tra định dạng JSON, field bắt buộc, enum, khoá ngoại, kỹ năng, HTML/script, dữ liệu cá nhân, mã hoá tiếng Việt, trùng lặp. |
| 4–5. Chuẩn hoá công ty, kỹ năng | Công ty khớp theo `name` và email chủ tài khoản. Kỹ năng thêm bằng `INSERT IGNORE` (khoá `canonical_name` UNIQUE), alias và quan hệ cũng dùng `INSERT IGNORE`. |
| 6. Ánh xạ nhóm ngành | Ghi vào `job_postings.field`. Nhóm ngành chỉ có trong JSON. |
| 7. Giải khoá ngoại | Tìm `company_id` theo tên, `skill_id` theo tên. Nếu thiếu thì **dừng và báo lỗi** kèm `external_id`. |
| 8. Kiểm tra trùng | Bỏ qua tin đã có cặp (công ty, tiêu đề). Bỏ qua tài khoản HR đã tồn tại. |
| 9–10. Dry run, import thử | Dry run là `validate300.py` cùng lần chạy engine OKF thật trên cả 300 tin (`eval300.py`). Import thử chạy trên DB dev bằng `sscip-all.cmd`. |
| 11–14. Kiểm tra quan hệ, API danh sách, API chi tiết, matching | `smoke.ps1` (28 kiểm tra) và mở web xem trực tiếp. `GET /jobs` phải trả về ≥ 300 tin đang mở (đã có 24 tin cũ từ 0006). |
| 15. Báo cáo | `DATASET_VALIDATION_REPORT.md`, `MATCHING_EVALUATION_REPORT.md`, `PROJECT_MEMO.md`. |

## Tính idempotent và an toàn

- Chạy lại `up` không tạo dữ liệu trùng: bỏ qua email HR đã có, bỏ qua cặp (công ty, tiêu đề) đã có.
- Không dùng `TRUNCATE`, `DROP`, không reset DB, không bật `synchronize`.
- TypeORM chạy migration trong transaction (mặc định `transaction: 'all'`). Chỉ cần một tin lỗi, cả lô bị huỷ.
- Khi chạy với `NODE_ENV=production`, migration chỉ thêm kỹ năng, alias và quan hệ, không thêm công ty và tin.

## Rollback

`npm run migration:revert` một lần sẽ gỡ 0026:
1. Với từng tin của lô này (khớp theo công ty và tiêu đề), xoá các dòng trỏ tới tin mà không có cascade: `company_reviews` của các đơn ứng tuyển, `applications`, `mock_interview_sessions`. Sau đó xoá tin; `job_skills` và `match_results` tự xoá theo cascade.
2. Xoá 31 tài khoản HR của lô. `companies` tự xoá theo cascade.
3. Gỡ quan hệ, alias và kỹ năng mới, nhưng chỉ gỡ kỹ năng chưa được dữ liệu nào khác dùng.

Rollback **không đụng tới** 30 tin của 0023, 24 tin của 0006, hay bất kỳ dữ liệu người dùng nào.

## Rủi ro

- Nếu đã có đánh giá công ty gắn với đơn ứng tuyển vào tin demo của 0023, thì `down` của 0023 sẽ lỗi khoá ngoại, vì 0023 chưa xoá `company_reviews`. 0023 đã chạy nên không được sửa. Nếu cần gỡ 0023, phải xoá các đánh giá đó trước bằng tay. 0026 đã xử lý trường hợp này.
- Tin demo gắn tên thương hiệu thật. Không đưa lên môi trường công khai khi chưa xin phép.
