# M11 — Benchmark với nhãn độc lập: hướng dẫn chạy

**Trạng thái 2026-12-06: công cụ đã đủ, còn thiếu nhãn do người chấm.** Phần này không thể làm bằng máy: nếu
nhóm hoặc AI tự đặt nhãn rồi đo OKF trên chính nhãn đó, con số sẽ đo sự đồng ý của OKF với người viết OKF, không phải
độ chính xác. Vì vậy chưa có con số M11 nào trong tài liệu dự án.

## Đã có

| Thành phần | File |
|---|---|
| Chọn cặp CV–tin mù (không chứa điểm OKF), trải đều trùng kỹ năng ít / một phần / nhiều, chia `tune`/`test` theo tin | `backend/ai/app/tools/build_label_set.py` |
| Công cụ chấm 1–5 trong trình duyệt, tự lưu tiến độ, xuất `labels.csv` | `backend/ai/okf/eval/label-tool.html` |
| Quy trình chấm mù, thang điểm, luật không sửa nhãn sau khi xem OKF | `backend/ai/okf/eval/HUONG_DAN_CHAM.md` |
| Xuất đúng đầu vào OKF production cho các cặp đã chấm | `backend/ai/app/tools/export_okf_pairs.py` |
| Đồng thuận hai người chấm (Spearman, trùng khớp, lệch ≤ 1) | `backend/ai/okf/eval/agreement.py` |
| Đo OKF hiện tại, okf-1.1 và baseline đếm kỹ năng: Spearman, precision@K | `python -m okf.eval` |
| Chạy một lần nhấp (máy Windows có Docker, ngoài repo) | `E:\Capstone1\_check\sscip-m11-labelset.cmd`, `sscip-m11-eval.cmd` |

## Người chấm (chốt 2026-12-06)

Người chấm chính: **Tô Chính Nguyên** (thành viên nhóm). Vì người chấm biết cách hệ thống chấm, kết quả phải ghi là
"nhãn do nhóm tự chấm theo quy trình chấm mù", không phải nhãn độc lập. Để giảm lệch: chấm xong cả 60 cặp trước khi mở
bất kỳ điểm match nào, không mở trang Việc làm / Xếp hạng của các CV dùng để chấm trong lúc chấm, và nên nhờ thêm một
người thứ hai chấm ≥ 20 cặp (bước 4) để có mức đồng thuận.

## Việc nhóm cần làm (khoảng 2–3 buổi)

1. **Chuẩn bị ~15 CV** (CV hư cấu, hoặc CV có người đồng ý và đã che thông tin), mỗi CV một tài khoản sinh viên,
   chờ trạng thái "Đã phân tích". Cần ≥ 6 ngành để kết quả nói được gì về ngành ngoài CNTT.
2. Chạy `sscip-m11-labelset.cmd` → `backend/ai/okf/eval/label_sheet.json` (không commit, đã có trong `.gitignore`).
3. **Người chấm 1** (tốt nhất là giảng viên hoặc người làm tuyển dụng, không phải người viết OKF) chấm 60 cặp bằng
   `label-tool.html`, không mở điểm match trong lúc chấm, lưu `labels.csv` vào `backend/ai/okf/eval/`.
4. **Người chấm 2** chấm ít nhất 20 cặp, lưu `labels_<tên>.csv` cùng thư mục.
5. Chạy `sscip-m11-eval.cmd` → `E:\Capstone1\_check\m11\report.txt`: đồng thuận hai người, kết quả `tune` và `test`.
6. Chỉ được chỉnh `RELEVANCE_RULES` / trọng số dựa trên `tune`; muốn chỉnh thì phát hành phiên bản OKF mới
   (vd. okf-2.2.0), rồi báo cáo con số `test` **một lần**.

## Cách báo cáo

Ghi vào `MATCHING_BENCHMARK.md` §5: số cặp, số ngành, ai chấm (ghi rõ "nhãn do nhóm tự chấm" nếu không có người
ngoài), đồng thuận hai người (đây là trần hợp lý của mọi mô hình), Spearman/precision@2 của okf-2.x, okf-1.1 và
baseline trên `test`, 2–3 cặp lệch nhiều nhất và lý do. Kết quả kém hơn baseline cũng phải ghi.
