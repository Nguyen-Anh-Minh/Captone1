# MULTI_INDUSTRY_TEST_MATRIX.md — Kiểm thử matching đa ngành (MASTER PROMPT ADDENDUM §16–§17)

> Trạng thái ngày 2026-11-27. ✓ = có test tự động chạy được · ◐ = đúng theo thiết kế / có test đơn vị nhưng chưa có ca riêng
> cho ngành · ✗ = chưa có (ghi rõ lý do). **Không có số liệu chính xác nào ở đây**: chưa có bộ dữ liệu gán nhãn độc lập.

## 1. Test tự động đã có

| File | Nội dung | Kết quả |
|---|---|---|
| `backend/ai/tests/test_career_search.py` | Tìm theo cây trên dữ liệu nhỏ: domain → chuyên ngành, cùng chuyên ngành = liên quan, SIMILAR = chuyển đổi, kỹ năng dùng chung không tạo nghề, CV chưa đọc = chưa đủ dữ liệu | 7/7 |
| `backend/ai/tests/test_taxonomy_acceptance.py` | Trên **dữ liệu tri thức thật** (0032 + từ điển DB): 17 ví dụ §10, 15 cặp bắt buộc §16, 4 ca chéo ngành, 4 truy vấn rộng, đủ 11 ngành có cây | 41/41 |
| `backend/ai/tests/test_read_contract.py` | AI chỉ đọc dữ liệu Core qua view | 1/1 |
| `backend/core/.../knowledge-rules.spec.ts` | Chuẩn hoá không dấu, đề xuất thuật ngữ, trùng lặp, thứ tự cấp cây, vòng lặp, CSV | 8/8 |
| `backend/core/.../assessment.service.spec.ts` | Bộ câu AI của ngành cần duyệt lưu DRAFT; không sinh bộ thứ hai khi đang chờ duyệt | 19/19 |
| `backend/core/.../talent-ranking.spec.ts` | Tìm theo từ khoá: ẩn danh, chặn ref giả, ghi đề xuất khi không nhận diện | 3/3 |
| `backend/core/.../roadmap-knowledge.spec.ts` | Nhóm lộ trình theo chuyên ngành, kỹ năng dùng chung xếp "chung", đếm tin/doanh nghiệp thật | 1/1 |
| `sscip-migtest.cmd` (MySQL tạm từ bản sao lưu) | 0031/0032 up → revert ×2 → up; số liệu khớp, revert trả đúng dữ liệu cũ | đạt |

Lưu ý: kết quả "Android ↔ iOS", "SEO ↔ SEM", "Google Ads ↔ Facebook Ads", "Figma ↔ Adobe XD" ra **liên quan** (cùng chuyên ngành), không phải "chuyển đổi". Test chỉ khẳng định điều §5 bắt buộc: **không bao giờ là phù hợp trực tiếp**.

## 2. Ma trận theo ngành (17 nhóm §16)

Cột: 1 trùng khớp · 2 đồng nghĩa · 3 cùng domain · 4 chuyển đổi · 5 không liên quan · 6 còn thiếu · 7–8 kinh nghiệm · 9–10 bằng cấp · 11 chứng chỉ · 12 thiếu thông tin · 13 phủ định · 14 lộ trình · 15 HR tìm kiếm · 16 HR xếp hạng · 17 nhất quán SV–HR

| Ngành | 1 | 2 | 3 | 4 | 5 | 6 | 7–8 | 9–10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CNTT | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Y tế - Dược | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Kế toán - Tài chính | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Kinh doanh - Marketing | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Thiết kế - Sáng tạo | ✓ | ◐ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ |
| Kỹ thuật - Xây dựng | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Giáo dục - Đào tạo | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Luật - Pháp lý | ✓ | ◐ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ |
| Nhân sự - Hành chính | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |
| Du lịch - Nhà hàng - KS | ✓ | ◐ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ |
| Logistics | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ | ✓ | ◐ | ◐ | ✓ | ◐ | ◐ |

Vì sao nhiều ô ◐:
- **6, 7–11, 16 (OKF):** dùng chung một engine cho mọi ngành (`okf/engine.py`, `test_okf_v2.py`, `test_sectors.py`), chưa có ca riêng cho từng ngành. Cần một bộ tin + CV mẫu cho mỗi ngành.
- **13 phủ định:** parser có xử lý phủ định chung, chưa có CV mẫu phủ định cho từng ngành.
- **14 lộ trình:** logic lộ trình theo ngành có test đơn vị; chưa có test đầu-cuối cho từng ngành.
- **17 nhất quán SV–HR:** đúng theo thiết kế: HR xếp hạng và trang việc làm của sinh viên dùng cùng `MatchingService` và cùng cache.

## 3. Chỉ số chất lượng §17

| Chỉ số | Trạng thái |
|---|---|
| CV parsing success rate theo ngành | ✗ Chưa đo theo ngành. DB chỉ có CV của CNTT (357 kỹ năng), Y tế (48), Marketing (14), Kế toán (6), Nhân sự (3) |
| Skill extraction precision / recall | ✗ Không có dữ liệu gán nhãn độc lập |
| Exact / alias match accuracy | ◐ Chỉ có acceptance test ở mục 1 (đạt/không đạt), không phải tỷ lệ trên mẫu thật |
| Related skill relevance, job recommendation, ranking quality | ✗ Benchmark cũ (`MATCHING_BENCHMARK.md`) là **Synthetic Benchmark** và chủ yếu là CNTT; không dùng để đại diện cho các ngành khác |
| Learning roadmap relevance | ✗ Chưa đo |
| Matching latency | ◐ Có số tổng từ `/admin/ai-logs` (p50 11 ms, p95 276 ms), chưa tách theo ngành |
