# Bộ dữ liệu 300 tin tuyển dụng demo (SS-CIP)

Bộ dữ liệu demo gồm 300 tin, thuộc 6 nhóm ngành, đăng bởi 40 công ty thật. Toàn bộ là dữ liệu mô phỏng (`SYNTHETIC_DEMO`) và được nạp vào DB qua các migration có sẵn của dự án, không thêm bảng hay cột mới. Bộ này thay thế yêu cầu trong prompt "MASTER TASK: 300 high-quality job postings". Các phần đã lọc bỏ hoặc điều chỉnh so với prompt được liệt kê ở cuối file.

## 1. Nguồn và phân loại dữ liệu

| Nhóm | Số lượng | Trạng thái |
|---|---|---|
| Tin tuyển dụng có nguồn thật (`REAL_SOURCE`) | 0 | Không làm. Môi trường không xác minh được tin thật, và không được tự tạo URL nguồn. |
| Tin mô phỏng (`SYNTHETIC_DEMO`) | 300 | GENERATED DEMO DATA. Mỗi tin ghi rõ: "Dữ liệu mô phỏng phục vụ đồ án – không phải thông báo tuyển dụng chính thức". |
| Quyền lợi trong tin | — | Là quyền lợi giả lập. Mỗi tin có dòng ghi rõ đây không phải cam kết của doanh nghiệp. |
| Công ty (40) | 9 công ty của migration 0023 | VERIFIED: thông tin đã tra trên web, có link nguồn. Logo chính thức do người dùng tự lưu từ website công ty. |
| | 31 công ty mới | NOT VERIFIED: chỉ có tên, ngành, thành phố, website, lấy từ kiến thức công khai và chưa tra lại trong phiên. `verification_status = PENDING`, chưa có logo. |

Các công ty là doanh nghiệp thật, theo lựa chọn của chủ dự án. Vì vậy cần lưu ý:
- **Không đưa bộ dữ liệu này lên môi trường công khai** khi chưa xin phép dùng thương hiệu và logo.
- Migration 0026 tự bỏ qua phần dữ liệu công ty và tin khi chạy với `NODE_ENV=production`.

## 2. Các file

| File | Nội dung |
|---|---|
| `jobs-001.json` … `jobs-006.json` | Mỗi file 50 tin (300 tin chia theo thứ tự `external_id`). |
| `jobs-all.json` | Đủ 300 tin. Tin 1–30 là các tin đã nạp ở migration 0023, tin 31–300 nạp ở migration 0026. |
| `companies.json`, `sources.json` | 40 công ty, kèm trạng thái xác minh và nguồn logo. |
| `skills.json`, `skill-aliases.json`, `skill-relations.json`, `skill-taxonomy.json` | Kỹ năng mới, alias, quan hệ giữa các kỹ năng (ontology) và cây phân loại kỹ năng. |
| `dataset-manifest.json` | Bảng đếm theo nhóm ngành, cấp bậc, nguồn, và mã băm sha256 của `jobs-all.json`. |
| `DATABASE_SCHEMA_ANALYSIS.md`, `DATASET_FIELD_MAPPING.md` | Cấu trúc DB thật và cách ánh xạ từng field. |
| `DATASET_VALIDATION_REPORT.md` | Kết quả kiểm tra tự động và bảng thống kê. |
| `MATCHING_EVALUATION_REPORT.md`, `matching-eval.json` | Kết quả chạy engine OKF thật trên 300 tin. |
| `INTELLIGENT_MATCHING_PROPOSAL.md` | Đề xuất cải thiện matching (chưa làm). |
| `IMPORT_PLAN.md` | Cách import và cách rollback. |
| `../generator/gen300.py`, `validate300.py`, `eval300.py`, `spec_*300.py` | Nguồn sinh dữ liệu duy nhất và các script kiểm tra. |

## 3. Cách tạo, kiểm tra, import, rollback

```
python3 docs/demo-data/generator/gen300.py .        # sinh JSON + migration 0026 (seed cố định, chạy lại cho cùng kết quả)
python3 docs/demo-data/generator/validate300.py .   # 28 kiểm tra, lỗi thì trả exit 1
python3 docs/demo-data/generator/eval300.py .       # chạy OKF thật; cần môi trường Python của AI service
```

- **Import:** chạy migration như bình thường (core tự chạy khi khởi động, hoặc `npm run migration:run`). Chạy lại không tạo dữ liệu trùng: công ty được tìm theo email chủ tài khoản, tin được tìm theo cặp (công ty, tiêu đề).
- **Rollback:** dùng `down` của 0026. Lệnh này chỉ xoá đúng 270 tin và 31 công ty của lô 0026, không đụng tới dữ liệu khác. Chi tiết trong `IMPORT_PLAN.md`.
- **Không được** chạy lại `gen300.py` để sửa 0026 sau khi migration này đã chạy. Muốn thay đổi thì tạo migration mới.

## 4. Dùng cho matching

- Kỹ năng của mỗi tin nằm trong bảng `job_skills`, chia hai loại bắt buộc (REQUIRED) và ưu tiên (PREFERRED), kèm level tối thiểu từ 1 đến 5.
- Engine OKF chấm điểm bằng quan hệ trong `skill_relations` gồm 0016, 0023 và 0026: tổng 212 quan hệ.
- Mục "Cùng lĩnh vực, cần học thêm" dùng các kỹ năng gốc làm "lĩnh vực" (ví dụ Mobile Development). Xem `MATCHING_EVALUATION_REPORT.md`.

## 5. Phần đã lọc bỏ hoặc điều chỉnh so với prompt

| Yêu cầu trong prompt | Cách xử lý | Lý do |
|---|---|---|
| Tạo bảng Data Sources, Import Batches, Job Categories | Không tạo | Prompt không cho thêm bảng. Lô dữ liệu được nhận diện qua migration (0023, 0026), nhóm ngành ghi trong JSON. |
| Lưu `work_mode`, `vacancies`, `working_time`, `education_required`, `experience_max`, `source_type`, `is_demo` | Ghi thành dòng chữ trong `description` và `requirements` | DB không có cột tương ứng, và prompt cấm tự thêm cột. |
| Tin có nguồn thật (`REAL_SOURCE`) | 0 tin | Không xác minh được, và không được tự tạo nguồn. |
| 40–60 logo chính thức | 8 logo (từ migration 0024/0025), 31 công ty mới để trống, hiện chữ viết tắt | Máy chặn mạng tới website các công ty. Logo phải do người dùng tự tải. |
| Precision@5, NDCG@10 | Có tính, nhưng ghi rõ là nhãn tự đặt (self-labelled) | Không có người chấm nhãn. |
| Trọng số 45/20/10/15/10 | Chỉ ghi thành đề xuất | Khác với OKF hiện tại (0.8/0.1/0.1). Prompt cấm thay đổi engine. |
| Phân loại DIRECT_MATCH, RELATED_OPPORTUNITY, CAREER_TRANSITION, NOT_RECOMMENDED | Luật đề xuất, áp lên kết quả OKF thật trong bản đánh giá | Chưa có trên giao diện. Cần duyệt riêng. |
