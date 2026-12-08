# TC-CV-CONCURRENT-001 — báo cáo chạy 2026-11-27T23:57:42.212Z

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

## Kịch bản A — 1 sinh viên, 10 file cùng lúc vào cùng 1 CV

Kết quả: **PASS**

| CV | Người | Upload | HTTP | Upload (ms) | Trạng thái AI | AI xử lý (ms, server) | Kỹ năng | Kết quả |
|---|---|---|---|---|---|---|---|---|
| CV-01 | a | nhận | 202 | 905 | PARSED | 14122 | 5 | OK |
| CV-02 | a | nhận | 202 | 929 | PARSED | 14077 | 3 | OK |
| CV-03 | a | nhận | 202 | 706 | PARSED | 6871 | 16 | OK |
| CV-04 | a | nhận | 202 | 741 | PARSED | 6746 | 12 | OK |
| CV-05 | a | nhận | 202 | 911 | PARSED | 14105 | 6 | OK |
| CV-06 | a | nhận | 202 | 837 | PARSED | 6688 | 4 | OK |
| CV-07 | a | nhận | 202 | 907 | PARSED | 14068 | 9 | OK |
| CV-08 | a | nhận | 202 | 820 | PARSED | 6601 | 19 | OK |

- Yêu cầu: 8 · nhận: 8 · lỗi upload: 0 · từ chối đúng quy định: 0 · HTTP 5xx: 0
- AI: hoàn tất 8 · thất bại 0 · chưa xong 0
- Thời gian upload (ms): min 706 · max 929 · TB 845 · trung vị 871; cả đợt gửi: 963 ms
- Thời gian AI xử lý (ms, parsed_at − uploaded_at): min 6601 · max 14122 · TB 10410 · trung vị 10470
- Tổng thời gian từ request đầu tới CV cuối xong (đo phía client, sai số ±1000 ms do chu kỳ hỏi): 16913 ms
- Toàn vẹn: `{"activeCvs":1,"versionsStored":8,"acceptedRequests":8,"versionCountMatches":true,"versionNumbersUnique":true,"everyStoredVersionIsAnUpload":true,"checksumsMatchFiles":true,"duplicateChecksumsStored":0}`
- Hàng đợi: `"not sampled (ADMIN_EMAIL/ADMIN_PASSWORD not set)"`

Tài khoản test tạo trong lần chạy (vẫn còn trong DB): <test-account>
