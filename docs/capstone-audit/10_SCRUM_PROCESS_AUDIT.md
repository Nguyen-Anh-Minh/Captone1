# 10 — Software Process & Project Management Audit (Phase 10)

## 1. Tài liệu quản lý dự án tìm được

| Tài liệu | Có? | Phiên bản / ngày | Ghi chú |
|---|---|---|---|
| User Story | Có | `SmartCareer_UserStory_ver1.0.docx`, v1.0, 19-10-2026 (bản sao giống nhau ở 3 thư mục) | 21 US: GU01–02, RU01–02, ST01–07, BU01–05, AD01–02, SY01–03 |
| Test Case | Có | `C1SE.100-TestCase_SCIP_ver1.0.xlsx` (nhóm) và ver1.1 (bổ sung 03-12-2026) | xem 09 |
| Phân công | Có | `PHAN_CONG.md` (vai trò BE-1, BE-2, BE-3, FE-1, FE-2) | **Không ghi vai trò nào là ai** |
| Kiến trúc, ADR, quy ước | Có (Markdown) | `docs/ARCHITECTURE.md`, `docs/adr/0001–0008`, `BUSINESS_RULES.md`, `TESTING_AND_QUALITY.md` | — |
| Risk register | Có (Markdown) | `docs/audit/CONTINUOUS_ARCHITECTURE_RISK_REGISTER.md` | — |
| Gói `Capstone_C1SE100.rar` (gửi 2026-12-06 10:02) | Có, **chưa giải nén được** ở môi trường audit (không có công cụ RAR; cài thêm bị chặn) | 13 file: 01 Proposal (2,3 MB), 02 ProjectPlan, 03 UserStory (bản mới hơn v1.0, 128 KB), 04 Sprint_Backlog & Product_Backlog.xlsx, 05 Architecture, 06 DatabaseDesign, 07 User_interface_design, 08 TestPlan, 09 TestCase.xlsx, 10 Code_Standard, 11 Technologies_Stack, 12 TeamMeeting, 13 TeamReflection | Chỉ `05_Architecture.docx` (lưu không nén) đọc được → đối chiếu ở `03` §3b. **Cần giải nén** để audit các file còn lại |
| Hướng dẫn Slide & Poster A0 | Có (33 slide) | — | Đã áp dụng ở 15, 16, 17, 19 |
| PowerPoint bảo vệ của nhóm | **Không có** (không nằm trong gói RAR) | — | Cần để rà từng slide |

## 2. Bằng chứng quy trình từ Git

| Hạng mục | Số liệu (đọc `git log`, 2026-12-06) |
|---|---|
| Tổng commit nhánh hiện tại | 108 (10/2026: 41, 11/2026: 60, 12/2026: 7) |
| Merge | 39, trong đó 33 là "Merge pull request #…" → có dùng Pull Request |
| Nhánh tính năng | `feat/be1-auth-cv-roadmap`, `feat/be2-jobs-applications-admin`, `feat/be3-match-completion`, `feat/fe1-ui`, `feat/fe2-screens`, `feat/cv-pipeline`, `feat/skill-assessment`, `feature/pii-ollama-masking`… (khớp mô hình nhánh trong `PHAN_CONG.md`) |
| CI | `.github/workflows/ci.yml`: core (lint, test, build), ai (pytest + OKF gate), web, migrations |
| Commit có dấu hỗ trợ của AI (Claude) trong nội dung | 49 / 108 |
| Thay đổi chưa commit | 90 mục (s28–s30) — **phải commit trước khi chốt số liệu bảo vệ** |

## 3. Phát hiện

| ID | Phát hiện | Bằng chứng | Mức |
|---|---|---|---|
| PR-01 | Nhiều chức năng đã làm **chưa có User Story**: giải thích điểm OKF + eligibility, bản đồ nghề nghiệp (DNA, mobility, radar, what-if), đánh giá năng lực + kế hoạch học, xác nhận dữ liệu CV, Skill Passport, tìm ứng viên ẩn danh, nhiều HR, Admin vận hành AI / tri thức / danh mục model, lưu tin + việc đã lưu, phản hồi điểm, nháp tin trên server | so US v1.0 với ma trận 02 | High (hội đồng Process sẽ hỏi traceability) |
| PR-02 | User Story chỉ có v1.0 (19-10), không có lịch sử thay đổi yêu cầu sau đó | revision history của docx | High |
| PR-03 | US v1.0 ghi "AI-assisted CV improvement suggestions" ngoài phạm vi, nhưng test case TC-AI-03 kiểm 4 điểm phân tích CV → phạm vi không khớp | US table 26, Excel | Medium |
| PR-04 | Không có Product/Sprint Backlog, biên bản họp, retrospective → không chứng minh được Sprint Goal, Review, DoD | thiếu tài liệu | High — NEED TEAM INPUT |
| PR-05 | Không dùng GitHub Issues làm defect tracking (theo bằng chứng hiện có) dù `PHAN_CONG.md` yêu cầu | — | Medium |
| PR-06 | Tỉ lệ đóng góp của trợ lý AI cao (49/108 commit có dấu Claude; s20–s30 do AI viết, người dùng chạy pipeline) → cần mục "AI Usage & Human Verification" trung thực | `git log` | High |
| PR-07 | Ver1.1 test case do AI bổ sung và chạy; nhóm cần rà và ký xác nhận | 09 §2 | Medium |
| PR-08 | DoD thực tế có thể trình bày từ pipeline: lint + unit + build + migtest + smoke + tài liệu cập nhật | `sscip-admin-m1.cmd`, `ci.yml` | (điểm mạnh) |

**Không tạo** giờ làm, burndown hay biên bản họp vì không có bằng chứng.

Ma trận truy vết: `11_REQUIREMENT_TRACEABILITY.csv`.
