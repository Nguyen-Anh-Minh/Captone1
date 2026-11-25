# Tự chấm nhãn để đo chất lượng OKF

Người chấm là người trong nhóm (không phải giảng viên). Vì người chấm biết OKF, bộ nhãn dễ bị lệch theo cách OKF chấm.
Quy trình dưới đây giảm lệch đó; khi báo cáo phải ghi rõ **"nhãn do nhóm tự chấm theo quy trình chấm mù"**.

## 1. Chuẩn bị dữ liệu (khoảng 1 buổi)

- **Tin:** dùng các tin mẫu đang mở (migration 0006) hoặc tự đăng thêm; cần ít nhất 8 tin **có khai báo kỹ năng**.
- **CV:** cần khoảng 15 CV khác nhau, đã che thông tin cá nhân. Nguồn nên trộn: CV bạn bè cho phép dùng, CV mẫu trên mạng,
  vài CV nhóm tự viết. Đừng tự viết toàn bộ — CV tự viết thường "khớp" với cách hệ thống đọc.
  Mỗi tài khoản sinh viên chỉ có **một CV đang dùng** (`cvs.service.ts` từ chối CV thứ hai), nên cần khoảng 15 tài khoản
  sinh viên (đăng ký rồi xác thực email), mỗi tài khoản tải một CV ở `/student/cv` và chờ trạng thái "Đã phân tích".
- Không làm bài đánh giá hay sửa level trong lúc chuẩn bị, trừ khi muốn đo cả phần level (khi đó ghi lại).

## 2. Tạo bộ cặp cần chấm

PowerShell, ở thư mục gốc dự án (Docker đang chạy):

```
docker compose exec -T ai python -m app.tools.build_label_set --limit 60 | Out-File -Encoding utf8 backend/ai/okf/eval/label_sheet.json
```

Script chọn tối đa 60 cặp, mỗi tin tối đa 8 CV, trải đều nhóm trùng kỹ năng ít / một phần / nhiều (tính theo tên kỹ năng,
**không** theo OKF), xáo trộn thứ tự, và chia theo tin: nửa `tune`, nửa `test`. File không chứa điểm OKF.

## 3. Chấm mù

1. Mở `backend/ai/okf/eval/label-tool.html` bằng trình duyệt (nháy đúp file), bấm **Mở label_sheet.json**.
2. Với mỗi cặp: đọc tin và CV như một nhà tuyển dụng, chọn điểm 1–5 theo thang hiện trên trang, ghi lý do ngắn nếu phân vân.
3. Luật bắt buộc:
   - **Không** mở Match Score, Tìm ứng viên hay chạy `okf.eval` cho tới khi chấm xong cả 60 cặp.
   - Chấm thành 2–3 buổi, mỗi buổi ≤ 30 cặp, để tránh mệt rồi chấm qua loa.
   - Sau khi đã xem kết quả OKF, **không sửa nhãn**. Nếu thật sự chấm nhầm, ghi lại lý do sửa trong báo cáo.
4. Bấm **Xuất labels.csv**, lưu vào `backend/ai/okf/eval/labels.csv`.
   Tiến độ tự lưu trong trình duyệt; có thể **Nạp labels.csv đã chấm** để chấm tiếp trên máy khác.

## 4. Người chấm thứ hai (nên có)

Nhờ một thành viên khác, chưa đọc nhãn của bạn, chấm khoảng 20 cặp bằng cùng công cụ (điền tên ở ô "Người chấm",
file xuất ra là `labels_<tên>.csv`). Rồi:

```
docker compose cp backend/ai/okf/eval/labels.csv ai:/tmp/labels.csv
docker compose cp backend/ai/okf/eval/labels_<tên>.csv ai:/tmp/labels2.csv
docker compose exec ai python -m okf.eval.agreement /tmp/labels.csv /tmp/labels2.csv
```

Mức đồng thuận giữa hai người là "trần" hợp lý: OKF không thể được kỳ vọng tốt hơn mức hai người đồng ý với nhau.

## 5. Đo

Máy không cần cài Python: mọi lệnh chạy trong container `ai`.

```
Get-Content backend/ai/okf/eval/labels.csv | docker compose exec -T ai python -m app.tools.export_okf_pairs | Out-File -Encoding utf8 backend/ai/okf/eval/pairs.jsonl
docker compose cp backend/ai/okf/eval/labels.csv ai:/tmp/labels.csv
docker compose cp backend/ai/okf/eval/pairs.jsonl ai:/tmp/pairs.jsonl
docker compose exec ai python -m okf.eval /tmp/labels.csv /tmp/pairs.jsonl --split tune
docker compose exec ai python -m okf.eval /tmp/labels.csv /tmp/pairs.jsonl --split test
```

- Chỉnh trọng số OKF (nếu muốn) **chỉ dựa trên `tune`**. Báo cáo con số của `test`, đo một lần sau khi chốt trọng số.
- Báo cáo gồm: số cặp, Spearman và precision@2 của OKF so với baseline đếm kỹ năng, mức đồng thuận hai người chấm,
  2–3 cặp OKF lệch nhiều nhất kèm lý do.
- Nhãn và cặp chứa văn bản CV đã che — vẫn **không** commit `label_sheet.json`, `pairs.jsonl` nếu CV là của người thật.
