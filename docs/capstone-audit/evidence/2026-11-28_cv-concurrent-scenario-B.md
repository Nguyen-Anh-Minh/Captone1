# TC-CV-CONCURRENT-001 — báo cáo chạy 2026-11-28T01:38:57.671Z

Base URL: `http://host.docker.internal:3000/api/v1` · Kết luận chung: **PASS**

## Bộ dữ liệu

Ứng viên trong thư mục: 8 file loại CV; chọn 8. Bỏ qua: .jpg (image not selected (CV_INCLUDE_IMAGES≠1)), .ini (not a CV upload type), .png (image not selected (CV_INCLUDE_IMAGES≠1)). Trùng mã băm: 0.

| CV | Đuôi | MIME khai báo | Nội dung thực | Khớp quy tắc | Kích thước | SHA-256 (12) |
|---|---|---|---|---|---|---|
| CV-01 | .pdf | application/pdf | application/pdf | có | 528.4 KB | ade2b45dcd05 |
| CV-02 | .pdf | application/pdf | application/pdf | có | 836.9 KB | 2d325d1ebbea |
| CV-03 | .pdf | application/pdf | application/pdf | có | 179.9 KB | 4644b7c26859 |
| CV-04 | .pdf | application/pdf | application/pdf | có | 103.0 KB | 2e9e74a2afc9 |
| CV-05 | .pdf | application/pdf | application/pdf | có | 213.7 KB | 3d5f6165fd55 |
| CV-06 | .pdf | application/pdf | application/pdf | có | 180.0 KB | ef546f3ab8a4 |
| CV-07 | .pdf | application/pdf | application/pdf | có | 7442.2 KB | 8ae588f38f91 |
| CV-08 | .pdf | application/pdf | application/pdf | có | 168.1 KB | 3629cdca1084 |

## Kịch bản B — 10 sinh viên, mỗi người 1 file cùng lúc

Kết quả: **PASS**

| CV | Người | Upload | HTTP | Upload (ms) | Trạng thái AI | AI xử lý (ms, server) | Kỹ năng | Kết quả |
|---|---|---|---|---|---|---|---|---|
| CV-01 | b01 | nhận | 202 | 570 | PARSED | 10716 | 5 | OK |
| CV-02 | b02 | nhận | 202 | 602 | PARSED | 10685 | 3 | OK |
| CV-03 | b03 | nhận | 202 | 505 | PARSED | 6434 | 16 | OK |
| CV-04 | b04 | nhận | 202 | 409 | PARSED | 6724 | 12 | OK |
| CV-05 | b05 | nhận | 202 | 535 | PARSED | 6394 | 6 | OK |
| CV-06 | b06 | nhận | 202 | 533 | PARSED | 6400 | 4 | OK |
| CV-07 | b07 | nhận | 202 | 605 | PARSED | 10651 | 9 | OK |
| CV-08 | b08 | nhận | 202 | 531 | PARSED | 10745 | 19 | OK |

- Yêu cầu: 8 · nhận: 8 · lỗi upload: 0 · từ chối đúng quy định: 0 · HTTP 5xx: 0
- AI: hoàn tất 8 · thất bại 0 · chưa xong 0
- Thời gian upload (ms): min 409 · max 605 · TB 536 · trung vị 534; cả đợt gửi: 631 ms
- Thời gian AI xử lý (ms, parsed_at − uploaded_at): min 6394 · max 10745 · TB 8594 · trung vị 8688
- Tổng thời gian từ request đầu tới CV cuối xong (đo phía client, sai số ±1000 ms do chu kỳ hỏi): 12887 ms
- Toàn vẹn: `[{"owner":"b01","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b02","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b03","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b04","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b05","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b06","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b07","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403},{"owner":"b08","ownVersions":1,"ownVersionIsOwnFile":true,"crossUserReadBlocked":true,"crossUserHttp":403}]`
- Matching sau khi đọc CV (5829 ms cho 10 yêu cầu đồng thời): `[{"owner":"b01","http":200,"ms":27,"items":0,"usesOwnCv":true,"sectors":[]},{"owner":"b02","http":200,"ms":5754,"items":1,"usesOwnCv":true,"sectors":["Công nghệ thông tin"]},{"owner":"b03","http":200,"ms":5805,"items":10,"usesOwnCv":true,"sectors":["Công nghệ thông tin"]},{"owner":"b04","http":200,"ms":5799,"items":10,"usesOwnCv":true,"sectors":["Công nghệ thông tin"]},{"owner":"b05","http":200,"ms":997,"items":4,"usesOwnCv":true,"sectors":["Y tế - Dược"]},{"owner":"b06","http":200,"ms":1104,"items":5,"usesOwnCv":true,"sectors":["Nhân sự - Hành chính"]},{"owner":"b07","http":200,"ms":1699,"items":10,"usesOwnCv":true,"sectors":["Kinh doanh - Marketing"]},{"owner":"b08","http":200,"ms":5827,"items":10,"usesOwnCv":true,"sectors":["Công nghệ thông tin"]}]`
- Hàng đợi: `"not sampled (ADMIN_EMAIL/ADMIN_PASSWORD not set)"`

Tài khoản test tạo trong lần chạy (vẫn còn trong DB): <test-account>, <test-account>, <test-account>, <test-account>, <test-account>, <test-account>, <test-account>, <test-account>
