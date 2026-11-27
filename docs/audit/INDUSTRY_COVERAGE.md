# INDUSTRY_COVERAGE.md — Rà soát ngành nghề trong DB (MASTER PROMPT ADDENDUM §2)

> Nguồn: bản sao lưu DB dev `backups/20261127-054014/db.sql` (chỉ đọc, phân tích ngoài DB). Ngày 2026-11-27.
> Mọi con số dưới đây đếm trực tiếp từ dữ liệu, không ước lượng.

## 1. Dữ liệu thực tế trước khi chuẩn hoá

| Ngành (sector) | Tin đang đăng | Kỹ năng | Tên gọi khác | Quan hệ | Bộ câu hỏi | Câu hỏi |
|---|---|---|---|---|---|---|
| Công nghệ thông tin | 302 | 128 | 149 | 196 | 30 | 449 |
| Kinh doanh - Marketing (gồm cả Logistics) | 25 | 20 | 34 | 19 | 7 | 105 |
| Kế toán - Tài chính | 13 | 14 | 29 | 15 | 3 | 45 |
| Thiết kế - Sáng tạo | 12 | 14 | 26 | 14 | 0 | 0 |
| Nhân sự - Hành chính | 11 | 11 | 18 | 8 | 1 | 15 |
| Y tế - Dược | 10 | 18 | 54 | 17 | 9 | 135 |
| Du lịch - Nhà hàng - Khách sạn | 10 | 11 | 25 | 9 | 0 | 0 |
| Giáo dục - Đào tạo | 10 | 11 | 29 | 10 | 0 | 0 |
| Kỹ thuật - Xây dựng | 10 | 14 | 29 | 14 | 0 | 0 |
| Luật - Pháp lý | 10 | 11 | 19 | 11 | 0 | 0 |
| (kỹ năng dùng chung: Excel, Giao tiếp…) | — | 20 | 35 | 8 | 8 | 120 |
| (không thuộc ngành nào: tin rác "zc") | 1 | — | — | — | — | — |

- 18 giá trị "Ngành nghề" của tin (job field) → 10 nhóm ngành qua `job_field_sectors`. Mọi tin đều có kỹ năng.
- 62 công ty; 30 giá trị "industry" công ty tự gõ (không dùng cho matching).
- CV: 513 kỹ năng đã nhận diện — 357 CNTT, 85 dùng chung, 48 Y tế, 14 Marketing, 6 Kế toán, 3 Nhân sự. **Chưa có CV mẫu** của Luật, Giáo dục, Kỹ thuật, Thiết kế, Du lịch, Logistics.
- 13 hồ sơ sinh viên, chỉ 1 ghi Lĩnh vực.

## 2. Vấn đề phát hiện

1. **Danh sách ngành viết cứng** ở Core (`jobs/domain/sectors.ts`) và web (`config/sectors.ts`). Admin không thể thêm ngành (trái §3, §14). → Bảng `industries` (migration 0031), Core/web đọc từ bảng; danh sách cũ chỉ còn là dự phòng.
2. **Logistics bị xếp vào Kinh doanh - Marketing** (0028). → Ngành riêng "Logistics - Chuỗi cung ứng" (0032).
3. **Không có cây chuyên môn**: chỉ có ngành + loại kỹ năng (Domain/Tool…). Không biểu diễn được "Lập trình di động ⊃ Android, iOS, Flutter". → `career_nodes` + `skill_career_nodes`.
4. **14 tên gọi khác thực chất là kỹ năng khác** (trái §6 "cùng lĩnh vực ≠ tương đương"). Ví dụ: "chăm sóc người cao tuổi" của Lão khoa, "bim" của Revit, "siêu âm" của Chẩn đoán hình ảnh, "cnc" của Gia công cơ khí, "compensation and benefits" của Tính lương. → Chuyển sang đúng kỹ năng và nối bằng quan hệ (0032; `down` trả lại).
5. **57/58 bộ câu hỏi do AI sinh, đang ACTIVE, chưa ai duyệt**, gồm Y tế 9 bộ (135 câu), Kế toán - Tài chính 3 bộ (trái §13). → Chuyển về DRAFT; chỉ dùng sau khi Admin duyệt (theo cờ `requires_content_review` của ngành).
6. **Kho tri thức ngoài CNTT mỏng**: 11–20 kỹ năng/ngành. 5 ngành không có bộ câu hỏi nào.
7. Một số tin chỉ có kỹ năng dùng chung (VD "Thực tập sinh Kế toán tổng hợp": Communication, Excel). Matching các tin này dựa vào kỹ năng chung → chưa phân biệt được ngành. **Chưa sửa** (là dữ liệu tin, cần HR/Admin bổ sung kỹ năng chuyên môn).

## 3. Sau migration 0031/0032 (đếm từ dữ liệu sinh ra, đã kiểm trên MySQL tạm)

| Ngành | Kỹ năng trước → sau | Tên gọi | Quan hệ | Lĩnh vực / chuyên ngành / vị trí |
|---|---|---|---|---|
| Công nghệ thông tin | 128 → 132 | 158 | 203 | 7 / 22 / 23 |
| Y tế - Dược | 18 → 31 | 82 | 29 | 6 / 16 / 11 |
| Kinh doanh - Marketing | 20 → 24 | 44 | 29 | 2 / 10 / 7 |
| Kế toán - Tài chính | 14 → 25 | 57 | 26 | 4 / 14 / 8 |
| Giáo dục - Đào tạo | 11 → 16 | 42 | 17 | 3 / 7 / 5 |
| Kỹ thuật - Xây dựng | 14 → 22 | 44 | 23 | 4 / 12 / 11 |
| Thiết kế - Sáng tạo | 14 → 24 | 43 | 27 | 4 / 8 / 4 |
| Nhân sự - Hành chính | 11 → 14 | 24 | 14 | 2 / 6 / 4 |
| Luật - Pháp lý | 11 → 14 | 24 | 14 | 3 / 8 / 5 |
| Du lịch - Nhà hàng - Khách sạn | 11 → 14 | 34 | 15 | 3 / 7 / 6 |
| Logistics - Chuỗi cung ứng | 0 → 11 | 26 | 13 | 3 / 6 / 6 |
| Dùng chung | 20 → 20 | 35 | 9 | — |

Tổng: 347 kỹ năng (+75), 639 tên gọi (+192), 419 quan hệ (+98), 247 nút cây, 567 liên kết kỹ năng–nút. Mọi kỹ năng thuộc một ngành đều nằm trong cây (0 chưa phân loại).

## 4. Chưa có dữ liệu — không đánh dấu hoàn thành (§18)

- Ngành ở §4.12 (Nông nghiệp, Thực phẩm, Môi trường, Năng lượng, Bất động sản, Sản xuất, Truyền thông, Nghiên cứu khoa học): **không có tin, CV hay kỹ năng nào trong DB**. Không tự tạo. Admin thêm qua "Tri thức nghề nghiệp" khi có dữ liệu.
- Ngân hàng câu hỏi: 5 ngành chưa có bộ nào (Thiết kế, Du lịch, Giáo dục, Kỹ thuật, Luật). Bộ câu được AI sinh khi sinh viên yêu cầu; với Y tế, Luật, Kế toán - Tài chính thì phải chờ duyệt.
- Không có dữ liệu gán nhãn độc lập: các chỉ số precision/recall theo ngành **chưa đo được** (xem `docs/evaluation/MULTI_INDUSTRY_TEST_MATRIX.md`).
