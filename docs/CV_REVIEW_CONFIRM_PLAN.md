# Kế hoạch: Sinh viên xem lại, sửa và xác nhận dữ liệu đọc từ CV

Trạng thái: **ĐÃ LÀM** (2026-11-28, đợt 2). Quyết định §7: (1) OKF không dùng bản xác nhận — chỉ hiển thị; (2) không lưu lịch sử, chỉ `row_version`.

## 1. Vấn đề

- AI đọc CV ra `cv_versions.parsed_data.highlights` (education, experience, certifications, projects…, schema `backend/ai/app/schemas/cv_highlights.py`). Trang hồ sơ đã hiển thị chỉ đọc qua `GET /students/me/cv-highlights`.
- Sinh viên **không sửa được** chỗ AI đọc sai. HR và OKF đang dùng dữ liệu chưa được xác nhận.
- `parsed_data` là cột AI sở hữu (ADR-05). Core **không được ghi vào đó**.

## 2. Nguyên tắc

1. Không sửa `parsed_data`. Bản sinh viên sửa lưu riêng, gắn với `cv_version_id`.
2. Bản đã xác nhận được ưu tiên khi hiển thị. Bản AI giữ nguyên để đối chiếu và tính chỉ số chính xác của parser.
3. Tải CV mới sẽ tạo bản AI mới. Bản xác nhận cũ **không tự áp sang** phiên bản mới, nhưng giao diện gợi ý "dùng lại mục đã xác nhận".
4. Kỹ năng vẫn đi qua `cv_skills` hiện có. Phạm vi ở đây chỉ là học vấn, kinh nghiệm, chứng chỉ.

## 3. Migration `0035-cv-confirmed-data.ts` (bổ sung, có `down`)

```
cv_confirmed_data
  cv_version_id  CHAR(36) PK, FK cv_versions(id) ON DELETE CASCADE
  student_id     CHAR(36) NOT NULL, FK users(id)
  data           JSON NOT NULL        -- cùng hình dạng education/experience/certifications của highlights
  row_version    INT NOT NULL DEFAULT 1   -- khoá lạc quan, như users.row_version
  confirmed_at   DATETIME(3) NULL     -- NULL = đang là bản nháp
  updated_at     DATETIME(3) NOT NULL
  INDEX ix_cv_confirmed_student (student_id)
```
`down`: `DROP TABLE cv_confirmed_data`. Không đụng bảng cũ. Backup trước khi chạy, rồi chạy `sscip-migtest.cmd`.

## 4. API (Core, `@Roles(STUDENT)`)

| Method | Route | Ghi chú |
|---|---|---|
| GET | `/students/me/cv-review` | `{ cvVersionId, ai: {...}, confirmed: {...} \| null, rowVersion, confirmedAt }` của CV hiện tại |
| PUT | `/students/me/cv-review` | body `{ cvVersionId, rowVersion, data, confirm }`. Validate bằng DTO (giới hạn độ dài và số mục như schema AI). 409 khi CV đã đổi hoặc lệch `rowVersion`. `confirm: false` = nháp (rút xác nhận cũ), `true` = xác nhận. Đã gộp POST confirm vào đây; không phát outbox vì OKF không dùng bản này. |

- Kiểm tra quyền sở hữu: `cv_version_id` phải thuộc CV đang hoạt động của chính sinh viên (dùng lại `CvsService.owned`).
- Không ghi nội dung CV vào log hay audit. Chỉ ghi `cvVersionId` và số mục.
- `currentHighlights` trả bản `confirmed` nếu có, kèm cờ `source: 'CONFIRMED' | 'AI'`.

## 5. Giao diện

- Trang `/student/profile/cv-review`; link "Xem lại & sửa" trong mục "Thông tin từ CV" của hồ sơ.
- Hai cột: bên trái là AI đọc được (chỉ đọc), bên phải là form sửa. Mỗi mục có các thao tác thêm, xoá, sửa.
- Nút "Lưu nháp" và "Xác nhận". Gắn nhãn "Đã xác nhận ngày …" hoặc "Chưa xác nhận".
- HR: hiện không có màn hình HR nào đọc highlights (chỉ hồ sơ sinh viên và trợ lý), nên chưa cần nhãn phía HR.

## 6. Kiểm thử

- Unit: chặn sở hữu chéo (403/404), 409 khi lệch phiên bản, DTO từ chối dữ liệu vượt giới hạn, `currentHighlights` ưu tiên bản confirmed.
- Migtest: run, revert, run.
- Trình duyệt: tải CV mẫu cho `student@sscip.local`, sửa một mục học vấn, xác nhận, rồi kiểm tra hồ sơ và góc nhìn của HR.

## 7. Câu hỏi cần chủ dự án quyết định

1. OKF có dùng bản đã xác nhận khi chấm điểm không? Dùng thì sát thực tế hơn, nhưng sinh viên có thể tự nâng điểm. Đề xuất: dùng cho hiển thị; khi chấm thì chỉ dùng nếu mục đó cũng có trong bản AI, hoặc đánh dấu "tự khai".
2. Có cần lưu lịch sử chỉnh sửa không? Đề xuất: không, `row_version` là đủ.
