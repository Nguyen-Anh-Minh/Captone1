# ADR-0008: Nền tảng phục vụ mọi ngành nghề (nhóm ngành cho kỹ năng, tin tuyển dụng và CV)

**Bối cảnh.** Từ điển kỹ năng, quan hệ kỹ năng và tin mẫu đều xây cho ngành IT. Một CV bác sĩ chỉ khớp được vài kỹ năng chung (Lãnh đạo…), nên hệ thống vẫn xếp hạng CV đó với toàn bộ tin IT và gợi ý "Hỗ trợ kỹ thuật Android"; lộ trình học lấy kỹ năng từ mọi tin đang mở nên cũng toàn IT. Yêu cầu (2026-11-26): mọi CV, kể cả ngoài IT, phải được nhận diện kỹ năng, gợi ý việc đúng ngành và có lộ trình đúng ngành; trang việc làm có nhiều ngành.

**Quyết định.**
1. **10 nhóm ngành**: Công nghệ thông tin · Y tế - Dược · Kinh doanh - Marketing · Kế toán - Tài chính · Giáo dục - Đào tạo · Kỹ thuật - Xây dựng · Thiết kế - Sáng tạo · Nhân sự - Hành chính · Luật - Pháp lý · Du lịch - Nhà hàng - Khách sạn. Danh sách nằm ở Core `jobs/domain/sectors.ts` (FE `config/sectors.ts`, migration 0028 giống hệt).
2. **`skills.sector`** (migration 0028): nhóm ngành của kỹ năng; `NULL` = kỹ năng dùng cho mọi ngành (giao tiếp, Excel, tiếng Anh…), không bao giờ quyết định ngành của CV. Kỹ năng cũ là IT trừ danh sách trong `docs/demo-data/generator/spec_sectors.py`.
3. **`job_field_sectors`**: ánh xạ ngành (field) của tin sang nhóm ngành ("Thiết bị di động" → Công nghệ thông tin). Ngành không có trong bảng = chính nó là một nhóm (nhà tuyển dụng có thể gõ ngành khác).
4. **Từ điển thêm 111 kỹ năng** cho 9 ngành mới (tên tiếng Việt, alias tiếng Anh), 110 quan hệ IMPLIES/SIMILAR/PREREQUISITE trong từng ngành. Alias là cụm nhiều chữ hoặc không mơ hồ: một chữ chung chung ("chẩn đoán", "training", "KPI") sẽ biến CV IT thành CV ngành khác. Đã kiểm tra trên toàn bộ CV trong DB dev: không CV IT nào có thêm kỹ năng ngành khác.
5. **Ngành của CV** (`pickSectors`, Core): đếm nhóm ngành của các kỹ năng trong CV (bỏ kỹ năng chung); giữ nhóm nhiều nhất và mọi nhóm chiếm ≥ `SECTOR_MIN_SHARE` (30 %). CV không có kỹ năng chuyên ngành nào → dùng nhóm của "Lĩnh vực" trong hồ sơ; không có nữa → **không gợi ý gì** (không đoán bừa).
6. **Gợi ý việc làm** (`GET /match/recommended`): Core tính ngành rồi gửi `sectors` cho AI `/internal/ai/recommend`; AI chỉ chấm OKF các tin thuộc các ngành đó (giới hạn 100 tin áp dụng *trong* ngành). Điểm OKF không đổi. Trả thêm `sectors`, `sectorSource` (CV | PROFILE).
7. **Lộ trình học** (không chọn việc cụ thể) và **ngữ cảnh Trợ lý AI** chỉ lấy yêu cầu của tin cùng ngành.
8. **Kỹ năng khác trong CV**: các mục trong phần Kỹ năng của CV mà từ điển chưa có được giữ nguyên chữ và hiện ở hồ sơ ("Kỹ năng khác ghi trong CV"), không dùng để tính điểm (OKF chỉ dùng kỹ năng chuẩn hoá).
9. **Parse lại khi từ điển đổi**: kết quả parse lưu dấu vân tay từ điển (`parsed_data.dictionary`); tải lại đúng file cũ chỉ dùng lại kết quả cũ nếu cùng từ điển, nên CV tải trước 0028 được đọc lại với kỹ năng mới.
10. **Tin mẫu** (migration 0029, không chạy ở production): 16 công ty **giả lập** tên có "(Demo)", 90 tin của 9 ngành mới, mỗi tin ghi rõ là dữ liệu mẫu (SYNTHETIC_DEMO). Nguồn sinh: `docs/demo-data/generator/gen_sectors.py`.

**Không làm.** Không đổi giá trị `job_postings.field` của tin cũ (ánh xạ qua bảng); không chặn xem % phù hợp của tin khác ngành ở trang chi tiết (sinh viên vẫn tự xem được); không dùng LLM để đoán ngành.

**Hệ quả.**
- AI read contract v3 (ADR-0003): `v_ai_skills` thêm `sector`, `v_ai_open_jobs` thêm `sector` (từ `job_field_sectors`).
- Kỹ năng do Admin thêm sau này có `sector = NULL` (coi là kỹ năng chung) cho tới khi có màn hình gán nhóm ngành.
- CV đã phân tích trước 0028 vẫn mang kỹ năng cũ cho tới khi sinh viên tải lại CV.
- `SECTOR_MIN_SHARE` = 0,3 là [TO BE CONFIRMED].
