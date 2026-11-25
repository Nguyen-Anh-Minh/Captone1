# INTELLIGENT_MATCHING_PROPOSAL

Tài liệu dùng các nhãn sau:
- **VERIFIED**: đọc từ code hoặc chạy thật.
- **PROPOSED**: đề xuất, chưa làm, cần duyệt.
- **NOT VERIFIED**: chưa kiểm chứng.

Theo prompt, OKF và thuật toán matching **không bị thay đổi** trong đợt tạo dữ liệu này.

## 1. Hệ thống hiện đang dùng gì (VERIFIED, đọc từ `backend/ai/okf/engine.py` okf-1.1.0 và `app/services`)

| Kỹ thuật | Có không | Ở đâu |
|---|---|---|
| Khớp đúng từ khoá (Exact Keyword Matching) | Không dùng để chấm điểm. Chỉ dùng khi quét văn bản để tìm kỹ năng. | `SkillDictionary.find_in_text` |
| Khớp theo mã kỹ năng (Skill ID Matching) sau khi chuẩn hoá alias | Có | `skill_normalizer.py`: bỏ dấu, viết thường, alias. Có thể khớp gần đúng (rapidfuzz, ngưỡng 92) nếu cài thư viện. |
| Chấm điểm có trọng số (Weighted Matching) | Có | REQUIRED 1.0, PREFERRED 0.4. Điểm = 0.8 × kỹ năng + 0.1 × kinh nghiệm + 0.1 × lĩnh vực − phạt. |
| Khớp theo quan hệ kỹ năng (Knowledge-based / Taxonomy Matching) | Có, qua ontology `skill_relations` | IMPLIES (tối đa 2 bước), SIMILAR, PREREQUISITE. Kỹ năng suy ra bị hạ 1 level. |
| Phạt thiếu kỹ năng bắt buộc | Có | −0.12 cho mỗi kỹ năng, tối đa −0.36. Kỹ năng thừa không bù được kỹ năng thiếu. |
| So khớp theo lĩnh vực (Domain Matching) | Một phần | (a) điểm lĩnh vực 10% tính theo số từ trùng giữa ngành của tin và ngành học. (b) Mục "Cùng lĩnh vực, cần học thêm" (`adjacent.py`) dùng kỹ năng gốc để chọn tin, nhưng không cộng điểm. |
| Độ tương đồng ngữ nghĩa / embedding | **Không có** | Cột `job_postings.embedding` có trong schema nhưng không được dùng. OPEN_DECISIONS §3 chưa chốt phương án. |
| Kết hợp nhiều phương pháp (Hybrid) | Kết hợp tri thức + trọng số, chưa có phần ngữ nghĩa | — |

Kết quả chạy thật trên 300 tin (xem `MATCHING_EVALUATION_REPORT.md`):
- **Android và iOS** cùng thuộc Mobile Development. Ứng viên Android được xếp tin iOS vào RELATED_OPPORTUNITY, nhưng iOS, Swift, Xcode và UIKit vẫn bị liệt kê là **thiếu**. Hệ thống không tự gán Swift cho ứng viên chỉ vì họ biết Kotlin.
- **React và Vue:** đã có quan hệ SIMILAR 0.5 từ 0016, cùng IMPLIES tới JavaScript.
- **Java và C#:** đã có quan hệ SIMILAR 0.5 từ 0016, và cả hai cùng IMPLIES tới OOP (0.7).
- **Laptop Repair và PC Repair:** Laptop Repair ⇒ Computer Hardware ⇒ Hardware Troubleshooting. Kỹ thuật viên laptop được xếp vào các nghề phần cứng.
- **Lập trình di động và sửa chữa di động:** không có cạnh nào nối hai nhóm. Ứng viên Android nhận 0 điểm với tin sửa chữa smartphone, và ngược lại.

## 2. Hạn chế của OKF hiện tại

1. **Chưa phân loại kết quả.** Hệ thống chỉ trả một điểm số, chưa có nhãn như "chuyển hướng nghề" hay "phù hợp trực tiếp".
2. **Kỹ năng chỉ có trong CV bị tính là level 2, độ tin cậy 0.4.** Tin yêu cầu level 3 sẽ coi kỹ năng đó là chưa đạt, dù kỹ năng có thật. Ví dụ: tin iOS ở Thế Giới Di Động chỉ được 1%.
3. **Điểm lĩnh vực chỉ so trùng từ.** "Thiết bị di động" và "Công nghệ thông tin" không có từ chung nên chỉ được 0.5.
4. **Có kỹ năng gốc chung nhưng không mang nghĩa lĩnh vực.** Ví dụ Git: GitHub và GitLab cùng trỏ vào Git. Hệ quả là xuất hiện kiểu gợi ý "cùng lĩnh vực Git" (thấy trong bản đánh giá).
5. **Không có khớp ngữ nghĩa.** Tin dùng từ ngoài từ điển và alias sẽ không được nhận ra. Kiểm tra trên 12 persona: 0 kỹ năng không nhận diện được sau khi thêm alias của 0026.

## 3. Đề xuất (PROPOSED, chưa làm, cần duyệt riêng từng mục)

| # | Đề xuất | Tác động | Ghi chú |
|---|---|---|---|
| P1 | Trả thêm `recommendationType` cho mỗi kết quả gợi ý, theo luật đã thử trong bản đánh giá: DIRECT_MATCH (điểm ≥ 0.6, không thiếu kỹ năng bắt buộc), RELATED_OPPORTUNITY (điểm ≥ 0.4, hoặc cùng lĩnh vực và khớp ≥ 2 kỹ năng), CAREER_TRANSITION (cùng lĩnh vực nhưng khớp < 2), NOT_RECOMMENDED | Thêm field vào hợp đồng API `/match/recommended`; FE hiển thị nhãn | Không đổi điểm. Ít rủi ro nhất. |
| P2 | Danh sách loại trừ cho "lĩnh vực": bỏ các kỹ năng gốc mang tính công cụ (Git) | Sửa `adjacent.py`, thêm test | Sửa hạn chế 4 |
| P3 | Gắn cờ "lĩnh vực" cho kỹ năng: cột `skills.is_domain` BOOLEAN DEFAULT FALSE, hoặc dùng `category = 'Domain'`, và đưa vào view `v_ai_skills` (view v3, CREATE OR REPLACE) | Migration bổ sung (có `down`), sửa view | Thay quy tắc "≥ 2 cạnh mạnh" bằng dữ liệu tường minh |
| P4 | Thử bộ trọng số của prompt (45/20/10/15/10) dưới dạng **okf-1.2 chạy song song**, chỉ ghi log, không hiển thị | Thêm phiên bản engine, chạy bộ đo OKF và nhãn chấm (`okf/eval`) | Prompt yêu cầu hiệu chỉnh bằng dữ liệu đánh giá. Hiện chưa có nhãn của người chấm → **BLOCKED** cho tới khi có nhãn. |
| P5 | Thêm khớp ngữ nghĩa (embedding đa ngôn ngữ, OPEN_DECISIONS §3 phương án A) chỉ để **xếp hạng phụ** khi bằng điểm | Thư viện mới cho AI service (~500 MB), ADR mới | Ngoài stack hiện tại. Không được che lấp việc thiếu kỹ năng bắt buộc. |

Nguyên tắc cho mọi đề xuất:
- Không cộng điểm hai lần cho cùng một kỹ năng (OKF đã lấy bằng chứng mạnh nhất cho mỗi kỹ năng).
- Lĩnh vực và ngữ nghĩa không được bù cho kỹ năng bắt buộc còn thiếu.
- Không dùng giới tính, tuổi, ảnh, dân tộc, tôn giáo làm tiêu chí. Hiện OKF không nhận các dữ liệu này (VERIFIED: đầu vào chỉ gồm kỹ năng, kinh nghiệm, văn bản ngành học).
