# UNIVERSAL_CAREER_TAXONOMY.md — Tri thức nghề nghiệp đa ngành

> MASTER PROMPT ADDENDUM §3–§14. Migration 0031 (schema), 0032 (dữ liệu, sinh bởi
> `docs/demo-data/generator/gen_taxonomy.py` từ `spec_taxonomy.py`). Hiện trạng dữ liệu: `docs/audit/INDUSTRY_COVERAGE.md`.

## 1. Nguyên tắc
- **Một thuật toán cho mọi ngành.** Engine (OKF, tìm ứng viên, lộ trình) không có nhánh theo tên ngành hay tên kỹ năng. Ngành, cây chuyên môn, kỹ năng, tên gọi, quan hệ đều là **dữ liệu** Admin quản lý. Thêm ngành mới không phải sửa code.
- **Không bịa quan hệ.** Thuật ngữ chưa biết được ghi thành *đề xuất* để Admin quyết định. Hệ thống không tự tạo kỹ năng hay quan hệ.
- **Cùng lĩnh vực ≠ tương đương.** Hai thuật ngữ gần nhau là *quan hệ*, không phải *tên gọi khác*, trừ khi thật sự cùng một kỹ năng.

## 2. Phân cấp

| Prompt §3 | Lưu ở | Ghi chú |
|---|---|---|
| Industry | `industries` (trước đây là chuỗi `skills.sector`) | Đổi tên ngành tự lan sang `skills.sector`, `job_field_sectors.sector` (FK ON UPDATE CASCADE) |
| Professional Domain → Specialization → Job Family → Job Role | `career_nodes` (cây tự tham chiếu, `kind`) | Cấp sau phải thấp hơn cấp trước; được bỏ qua cấp. Thêm cấp mới = dữ liệu |
| Skill Category | `skills.category` | Domain, Tool, Framework, Language, Soft skill, Cloud |
| Canonical Skill | `skills` | `sector = NULL`: dùng chung mọi ngành (Excel, Giao tiếp) |
| Skill Alias | `skill_aliases` | Tiếng Việt có dấu / tiếng Anh. **Không dấu** do engine tự gấp, không cần lưu |
| Kỹ năng ∈ nhiều nhóm | `skill_career_nodes` | Excel thuộc Kế toán, Nhân sự, Phân tích dữ liệu, Logistics… mà không nhân bản |

## 3. Quan hệ kỹ năng (§5) — cách hiểu và cách tính

| Loại §5 | Lưu thế nào | Matching (OKF) | Tìm ứng viên | Giao diện |
|---|---|---|---|---|
| EXACT_MATCH | tên chuẩn | đạt | Phù hợp trực tiếp | xanh |
| ALIAS_MATCH | `skill_aliases` | đạt | Phù hợp trực tiếp | xanh |
| RELATED_SKILL | `skill_relations` IMPLIES (độ mạnh) | bằng chứng một phần, cần xác minh | Chuyên môn liên quan | vàng |
| TRANSFERABLE_SKILL | `skill_relations` SIMILAR | nền tảng chuyển đổi, không phải đạt | Nền tảng chuyển đổi (hoặc liên quan nếu cùng chuyên ngành) | vàng |
| PREREQUISITE | `skill_relations` PREREQUISITE | không bao giờ là bằng chứng | — | "Nên học trước" trong lộ trình |
| SAME_DOMAIN | cùng nút cha / cùng chuyên ngành trong `career_nodes` | **không cộng điểm** | mở rộng tìm kiếm | — |
| PARENT_CHILD | quan hệ cha–con của `career_nodes` | không cộng điểm | tìm theo nút cha thấy kỹ năng nút con | — |
| CROSS_DOMAIN | quan hệ giữa kỹ năng hai ngành khác nhau | như loại gốc | như loại gốc | Admin lọc "liên ngành" |

Kỹ năng dùng chung (`sector = NULL`) không bao giờ làm một ứng viên "cùng nghề" với một nghề khác (§16: CV kế toán có Excel ≠ ứng viên Android).

## 4. Đường đi của một thuật ngữ (§6)
1. Chuẩn hoá: chữ thường, bỏ dấu, gộp khoảng trắng (Core `foldKey` = AI `skill_normalizer.clean`).
2. Khớp chính xác tên chuẩn. 3. Khớp tên gọi khác.
4. Khớp nút cây (tên, tên tiếng Anh, từ khoá); nếu không có thì tìm nút chứa đủ mọi từ của truy vấn.
5. Mở rộng qua quan hệ và cây (bảng §3).
6. Chưa nhận diện được → ghi `knowledge_proposals` (từ phân tích JD và tìm kiếm của HR), kèm kỹ năng gần nhất theo độ giống chữ.
7–8. Admin chọn: tên gọi khác của kỹ năng X / kỹ năng mới (có thể kèm quan hệ) / bỏ qua.

## 5. Nguồn và duyệt dữ liệu
- `source`: SEED (có sẵn), CURATED_AI (soạn với hỗ trợ AI ở 0032, **dùng ngay** theo quyết định của dự án ngày 2026-11-27, chờ Admin rà soát), ADMIN.
- `reviewed_at`: thời điểm Admin xác nhận. Danh sách chờ rà soát ở tab "Duyệt & đề xuất".
- Mọi thay đổi qua Admin được ghi vào `knowledge_audit_logs` (trước/sau, người làm).
- Nội dung AI (bộ câu hỏi) của ngành có `requires_content_review = 1` (mặc định: Y tế - Dược, Luật - Pháp lý, Kế toán - Tài chính) được lưu ở DRAFT, **không phục vụ** cho tới khi Admin duyệt (§13).

## 6. Bộ nhớ đệm và phiên bản (§20)
- AI nạp từ điển, quan hệ và cây mỗi 5 phút. Kết quả match có khoá gồm hash quan hệ và dấu vân tay từ điển, nên đổi dữ liệu là cache tự hết hạn.
- Prompt kế hoạch học tăng lên `learning-plan@2` (thêm lưu ý nghề cần giấy phép), nên kế hoạch cũ không còn dùng.

## 7. API
`/admin/knowledge/*` (ADMIN) và `GET /industries` (công khai). Xem FEATURE_MAP "Cập nhật 2026-11-27 — Tri thức đa ngành".
