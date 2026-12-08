# 00 — Audit Progress (checkpoint)

Bắt đầu 2026-12-06 09:38 (+07). Chế độ: **chỉ audit + kiểm thử an toàn**, không sửa source code. Ngoại lệ đã được người
dùng yêu cầu trước đó trong cùng ngày: xoá mềm 37 tài khoản kiểm thử qua Admin (09:00).

| Phase | Trạng thái | File đã đọc / lệnh đã chạy | Kết quả | Vấn đề | Chưa xác minh |
|---|---|---|---|---|---|
| 1 Inventory | DONE | `git branch/log/status` (read-only), `find` *.docx/pptx/xlsx trong `E:\Capstone1`, `Downloads`; package.json, requirements.txt, docker-compose.yml, ci.yml; `SmartCareer_UserStory_ver1.0.docx`; Test Case ver1.0/1.1 | HEAD 9239bc3 + 90 thay đổi chưa commit; deploy s30 09:15 | Thiếu Proposal, Plan, Backlog, PowerPoint, hướng dẫn slide | Phiên bản tài liệu Word khác (không có file) |
| 2 Functional | DONE | API/UI thật (`evidence/2026-12-06_runtime-retest-log.md`), smoke, E2E, test case | `02_FUNCTIONAL_AUDIT.md` | D-01, D-02 | Bước UI của 2 ca; UI HR/Admin chi tiết |
| 3 Architecture | DONE | compose, app.module, messaging, AI config, ADR, ARCHITECTURE.md | `03_*`, `diagrams/01–04` | Tài liệu triển khai mô tả TO-BE | Word Architecture Design (không có) |
| 4 Database | DONE (static + runtime gián tiếp) | 39 migration, cvs.service, retention job | `04_*`, `diagrams/05` | DBW-01..05 | Truy vấn DB trực tiếp |
| 5 AI/OKF | DONE | engine.py, pii.py, llm_gateway.py, config.py, ai-stages, benchmark | `05_*`, ví dụ truy vết chạy thật | Không có nhãn độc lập | Recall PII, prompt injection |
| 6 Security | DONE | auth guard/service, routes scan, compose | `06_*` | SR-01..11 | Dependency scan, pentest |
| 7 Performance | DONE (dùng số đo cùng ngày) | perf reports, cvperf, docker-stats | `07_*` | PF-02 | Bậc 5/10/20 CV; CPU; Lighthouse; fault injection |
| 8 UI/UX | DONE (ứng viên) | trang ứng viên, ảnh thật | `08_*` | UI-03 mock chết | HR/Admin UI, mobile s30 |
| 9 Testing | DONE | core-test.log, ai-test.log, Excel | `09_*` (retest 6 ca) | — | AI full suite trên bản hiện tại |
| 10 Process | PARTIAL | User Story, PHAN_CONG.md, git log | `10_*`, `11_*.csv`, `12_*` | PR-01..08 | Thiếu tài liệu Scrum |
| 11 Defense gaps | DONE | — | `18_*` (60 + 25 câu) | — | — |
| 12 PowerPoint | BLOCKED (gap) / DONE (nội dung mới) | — | `15_*`, `16_*`, `17_*` | Không có file .pptx | Rà từng slide |
| 13 Evidence register | DONE | — | `13_*.csv` (32 dòng) | — | — |
| 14 Fix backlog | DONE | — | `14_*.csv` (22 mục, không có P0) | — | — |
| 15 Final | DONE | — | `01_*`, `19_*`, `20_*` | — | — |

**Bước tiếp theo (khi có đầu vào):** nhận file PowerPoint + hướng dẫn Slide & Poster + Proposal/Plan/Backlog → rà
Phase 10 và 12 từng slide; nhóm điền `12_MEMBER_CONTRIBUTION.md` §4; sau khi commit s28–s30, cập nhật cột Git Commit
trong `13_MASTER_EVIDENCE_REGISTER.csv`.

Dữ liệu thử nghiệm đã tạo hôm nay trên DB dev (không xoá được qua API hoặc giữ lại có chủ đích): 1 dòng
`ai_model_registry` (Google / gemini-2.0-flash / cv-parse-v3, dữ liệu của TC-AI-08) và 1 phản hồi điểm `TOO_HIGH` của
tài khoản sinh viên demo. Bản nháp tin và tin đã lưu dùng để thử đã được xoá.

## Cập nhật 2026-12-06 10:02–10:30

- Người dùng duyệt sửa D-01, D-02 → **s32**: `admin/dto/ai-models.dto.ts` (prompt version cho phép `@`),
  `admin-ai-governance.service.ts` (đối chiếu "đang chạy" theo cả prompt), `common/filters/all-exceptions.filter.ts`
  (`fromBodyParser`: body quá lớn → 413, JSON sai → 400) + 3 spec. Chờ chạy `sscip-admin-m1.cmd`, sau đó retest API.
- Đã đọc `Hướng dẫn Slide & Poster A0` (33 slide) → cập nhật 15, 16 (khung 21 slide chính thức), 17, 19.
- `Capstone_C1SE100.rar`: đọc được danh mục 13 file; chỉ `05_Architecture.docx` (v1.4) giải nén được → `03` §3b.
  12 file còn lại (Proposal, Plan, UserStory mới, Backlog xlsx, DB Design, UI Design, TestPlan, TestCase, Code Standard,
  Tech Stack, TeamMeeting, TeamReflection) **chờ người dùng giải nén** vào `E:\Capstone1\Docs\Capstone_C1SE100\`.
- Không có PowerPoint bảo vệ trong gói → rà từng slide vẫn BLOCKED.

**Việc kế tiếp khi có file giải nén:** Phase 10 đầy đủ (Scrum, sprint, giờ cam kết/hoàn thành, burndown, meeting,
reflection), cập nhật RTM với User Story mới và Product Backlog, đối chiếu DB Design / UI Design / Test Plan với code,
điền số thật vào slide 4, 6, 15 của `16_POWERPOINT_V2_CONTENT.md`.

