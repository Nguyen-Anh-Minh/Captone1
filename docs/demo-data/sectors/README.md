# Dữ liệu đa ngành (ADR-0008)

Sinh bằng `python3 docs/demo-data/generator/gen_sectors.py` (chạy từ thư mục gốc repo; có seed, chạy lại ra cùng kết quả).

| File | Nội dung |
|---|---|
| `skills.json` | 10 nhóm ngành, ánh xạ ngành → nhóm, kỹ năng chung (sector NULL), nhóm ngành của kỹ năng cũ, 111 kỹ năng mới + alias, 110 quan hệ |
| `companies.json` | 16 công ty **giả lập**, tên có "(Demo)", chủ tài khoản `hr.<key>@demo.sscip.local` / `Business@12345` |
| `jobs.json` | 90 tin của 9 ngành ngoài IT (10 tin/ngành), mỗi tin ghi "Dữ liệu mẫu (SYNTHETIC_DEMO)" |

Nguồn sinh: `generator/spec_sectors.py` (từ điển, quan hệ, ánh xạ), `generator/spec_sector_jobs.py` (công ty, vai trò, mức lương theo cấp bậc).

**Đây là dữ liệu minh hoạ, không phải tin thật.** Nội dung tin viết theo bố cục thường gặp của tin tuyển dụng Việt Nam (mô tả, nhiệm vụ, yêu cầu, kỹ năng), không chép tin thật nào; công ty không tồn tại. Mức lương là khoảng giả định theo cấp bậc, không phải số liệu thị trường.

Kiểm tra đã làm khi sinh: không trùng (công ty, tiêu đề); kỹ năng của tin đều có trong từ điển; alias không trùng; văn bản không có `;`, `•` và dòng không bắt đầu bằng số (cách web tách dòng). Đối chiếu từ điển mới với toàn bộ CV trong DB dev: không CV IT nào bị thêm kỹ năng của ngành khác; CV bác sĩ mẫu nhận ra Lão khoa, Chăm sóc giảm nhẹ, Cơ xương khớp, Giáo dục sức khỏe, Hồ sơ bệnh án điện tử → ngành Y tế - Dược.
