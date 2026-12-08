# 12 — Member Contribution (Phase 10 §22)

**Cảnh báo trước khi dùng file này:** số commit không đo được đóng góp, và trong dự án này tên tác giả Git còn **không
trùng với người viết code** ở nhiều commit gần đây (xem §2). Mọi dòng "phụ trách" dưới đây là NEED TEAM CONFIRMATION
cho tới khi nhóm điền và ký xác nhận.

## 1. Thành viên (theo `SmartCareer_UserStory_ver1.0.docx`, bảng phê duyệt)

| Thành viên | Vai trò ghi trong tài liệu | Tài khoản Git nhận diện được | Commit (nhánh hiện tại) | Trong đó có dấu hỗ trợ của AI (Claude) |
|---|---|---|---|---|
| Nguyễn Anh Minh | Team Leader / Scrum Master | `Nguyen-Anh-Minh`, `Nguyễn Anh Minh` (chủ repo GitHub, người merge PR) | 27 (gồm 26 merge/commit) | 13 |
| Tô Chính Nguyên | Team Member | `To Chinh Nguyen` | 48 | 33 |
| Nguyễn Uy Vinh | Team Member | `uyvinh` (suy từ tên) | 6 | 0 |
| Phạm Khánh Hiệp | Team Member | `phamhiep128` (suy từ tên) | 1 (README) | 0 |
| Nguyễn Ngân Thi | Team Member | **không xác định** | 0 nhận diện được | — |
| ? | ? | `noobhehe0211-cloud` | 26 | 3 |

Mentor: ThS. Nguyễn Mạnh Đức (không tính đóng góp code).

## 2. Lưu ý quan trọng về tác giả commit

- Các commit từ 2026-11-27 trở đi mang tên `Nguyen-Anh-Minh` (vd. `cfdc019`, `f03846c`, `0ef31ed`, `427f1b3`,
  `5f54654`, `48b8f42`, `9239bc3`) được tạo trong các phiên làm việc với trợ lý AI trên máy của Tô Chính Nguyên và đẩy
  lên bằng script với tên tác giả đã cấu hình là `Nguyen-Anh-Minh` [Có khả năng cao — theo lịch sử phiên làm việc;
  NEED TEAM CONFIRMATION]. Như vậy số commit của Minh và Nguyên **không** phản ánh ai viết phần nào.
- 49/108 commit có dấu "Co-Authored-By: Claude" / "Claude-Session" trong nội dung: phần lớn code giai đoạn 11/2026–12/2026
  do trợ lý AI viết, thành viên chạy kiểm thử, deploy và quyết định. Điều này cần trình bày ở slide "AI Usage & Human
  Verification", không che giấu.
- Thay đổi s28–s30 (giao diện ứng viên, 4 ca test, việc đã lưu, thẻ nổi bật, migration 0039) **chưa commit**.

## 3. Vùng mã theo tài khoản Git (thư mục chạm nhiều nhất)

| Tài khoản | Thư mục chính | Ví dụ commit |
|---|---|---|
| `To Chinh Nguyen` (10-20 → 11-28) | `backend/core/src`, `apps/core` (cấu trúc cũ), `frontend/src/features`, `backend/ai/app` | nhiều |
| `noobhehe0211-cloud` (10-22 → 11-28) | `frontend/src/features`, `backend/core/src` | `2d7e6c6` pipeline CV nền, `4cdd807` Redis tuỳ chọn, `dd19222` hiệu năng che PII, `656433c` tổ chức module competency |
| `uyvinh` (11-05 → 11-25) | `backend/ai/app`, `docker-compose.yml` | `8c772f5` match rapidfuzz + cache key, `f8cf683` trợ lý AI Gemini + retry, `0cdae61` che PII regex + Ollama, `2bb5bf7` thay image MinIO |
| `Nguyen-Anh-Minh` | merge PR #1–#33; commit lớn từ 11-27 (xem §2) | `71a1eb6` FE1 redesign theo Figma (11-06) |
| `phamhiep128` | `README.md` | 1 commit 10-20 |

## 4. Mẫu để nhóm điền (bắt buộc trước khi làm slide "Team & Responsibilities")

| Thành viên | Vai trò dự án (BE-1/BE-2/BE-3/FE-1/FE-2/PO/SM) | Nghiệp vụ phụ trách | Module / thư mục | User Story / PB | API | Test case | Quyết định thiết kế | Khó khăn kỹ thuật | Bằng chứng (commit, PR, tài liệu) | Phần do AI hỗ trợ |
|---|---|---|---|---|---|---|---|---|---|---|
| Nguyễn Anh Minh | | | | | | | | | | |
| Tô Chính Nguyên | | | | | | | | | | |
| Nguyễn Uy Vinh | | | | | | | | | | |
| Phạm Khánh Hiệp | | | | | | | | | | |
| Nguyễn Ngân Thi | | | | | | | | | | |
