> **Bộ 300 tin (2026-11-25):** xem `docs/demo-data/recruitment/README.md`. 30 tin ở đây là một phần của bộ 300; 270 tin còn lại nạp ở migration 0026.

# Dữ liệu tuyển dụng demo & cơ chế matching (2026-11-25)

Bộ dữ liệu 30 tin tuyển dụng nhóm **IT / Software**, **Laptop / PC / Hardware**, **Mobile / Smartphone** cho web demo SS-CIP, kèm taxonomy kỹ năng và mô tả matching. Toàn bộ nạp vào DB qua migration, không có bảng mới.

> **Lưu ý pháp lý / trung thực:** 9 công ty là **công ty thật**. Tên, địa chỉ, quy mô, website và mô tả ngắn được tóm tắt từ nguồn công khai (link trong `companies.json`, trường `sources`). **Các tin tuyển dụng là nội dung demo do đồ án viết**, không phải tin chính thức của công ty. Mỗi tin ghi rõ điều này trong `source_note` và ở cuối phần mô tả trên web. Logo: 8 công ty có logo chính thức lưu từ website của chính công ty vào `frontend/public/logos` (migration 0024, web tự phục vụ, không gọi ra ngoài). FPT Software dùng logo FPT có sẵn trong Figma của nhóm. CellphoneS, GEARVN, Axon Active chỉ công bố logo chữ trắng (dành cho thanh đầu trang màu của họ), nên web dùng file `*-plate.svg`: logo gốc không chỉnh sửa, đặt trên đúng màu thanh đầu trang website của công ty (#D70018, #C10007, #0A1628), migration 0025. Logo là thương hiệu của công ty: chỉ dùng cho demo đồ án, đưa lên mạng công khai thì cần xin phép. Migration không chạy khi `NODE_ENV=production`.

## 1. Các file

| File | Nội dung | Ghi vào DB ở đâu |
|---|---|---|
| `jobs.json` | 30 tin, đủ mọi field của prompt (JSON array, ngày ISO, lương là number, `status: "active"`) | `job_postings` (0023) |
| `companies.json` | 9 công ty + nguồn | `users` (tài khoản HR) + `companies` |
| `skills.json` | 23 kỹ năng mới (alias, nhóm taxonomy) + kỹ năng có sẵn được dùng | `skills`, `skill_aliases` |
| `job_skills.json` | 170 dòng kỹ năng của tin (REQUIRED/PREFERRED, level tối thiểu 1–5) | `job_skills` |
| `skill_relations.json` | 43 quan hệ mới (IMPLIES / SIMILAR / PREREQUISITE + trọng số) | `skill_relations` (bảng của 0016) |
| `job_recommendation_rules.json` | Quy tắc gợi ý đang chạy + 1 đề xuất | Không phải bảng: quy tắc nằm trong code OKF/FE |
| `matching_examples.json` | Kết quả chạy **engine OKF thật** cho user Android | — |
| `generator/` | `spec_*.py` (nguồn duy nhất), `gen.py` (sinh JSON + migration 0023), `run_okf_examples.py` (chạy lại §4 bằng engine) | — |

Migration: `0022-job-levels.ts` (thêm cấp bậc JUNIOR/MIDDLE/SENIOR), `0023-demo-tech-jobs.ts` (dữ liệu, sinh từ các file trên). Tài khoản HR: email `owner_email` trong `companies.json`, mật khẩu `Business@12345`.

**Vì sao không tạo bảng `companies/skills/job_skills/skill_relations/job_recommendation_rules` mới như prompt?** Bốn bảng đầu đã có (0001, 0016), tạo lại sẽ trùng và tách đôi dữ liệu. Quy tắc gợi ý là logic có version trong engine (`okf-1.1.0`), đưa ra bảng sẽ làm điểm không còn tái lập được theo version. Các field prompt không có cột riêng (`vacancy`, `working_time`, `education_required`, `company_address`...) được ghi thành dòng trong `description/requirements`, và đầy đủ trong `jobs.json`.

## 2. Taxonomy kỹ năng

Nhóm được biểu diễn bằng quan hệ trong `skill_relations`, không bằng bảng cây: kỹ năng con `IMPLIES` kỹ năng ô dù.

| Nhóm (`group`) | Kỹ năng | Quan hệ chính |
|---|---|---|
| mobile-development | Mobile Development (ô dù), Android, iOS, Flutter, React Native, Kotlin, Swift, Dart, Jetpack Compose, SwiftUI, UIKit (Cocoa Touch), Android Studio, Xcode, Mobile UI, Firebase | Android/iOS ⇒ Mobile Development 0.85 · Flutter/React Native ⇒ 0.8 · Android ~ iOS 0.4 · Jetpack Compose ~ SwiftUI 0.5 · Android Studio ~ Xcode 0.4 · Kotlin→Android, Swift→iOS (nền tảng) |
| quality-assurance | Manual Testing, Mobile Testing, Appium, Selenium, Postman, Jira | Appium ⇒ Mobile Testing 0.75 · Mobile Testing ⇒ Manual Testing 0.6 · Selenium ~ Appium 0.4 |
| hardware-support | Computer Hardware, Laptop Repair, Hardware Troubleshooting, Electronics | Laptop Repair ⇒ Computer Hardware 0.8, ⇒ Hardware Troubleshooting 0.7 |
| mobile-device-support | Smartphone Repair, Soldering | Smartphone Repair ⇒ Hardware Troubleshooting 0.7, ⇒ Soldering 0.5 · Laptop Repair ~ Smartphone Repair 0.5 |
| it-support | Technical Support, Windows, macOS, Networking | Technical Support ⇒ Customer Service 0.5 · Windows ~ macOS 0.4 |
| tech-sales | Presales, Sales | Presales ⇒ Sales 0.6 · Presales ~ Technical Support 0.4 |
| software-engineering | REST API, JSON, Git, Debugging, Java | REST API ⇒ JSON 0.6 · Android/iOS ⇒ Debugging 0.4 |

Đầy đủ: `skills.json` + `skill_relations.json` (mới) và `migrations/0016-skill-ontology.ts` (136 quan hệ có sẵn).

## 3. Logic matching (OKF, đang chạy)

| Khái niệm | Định nghĩa trong hệ thống |
|---|---|
| **Exact match** | Ứng viên có đúng kỹ năng tin yêu cầu (sau chuẩn hoá alias: "cocoa touch" → UIKit, "lập trình android" → Android). Độ mạnh 1.0. |
| **Related match** | Không có đúng kỹ năng nhưng có kỹ năng liên quan qua `skill_relations`: IMPLIES (biết A nghĩa là biết B một phần, tối đa 2 bước), SIMILAR (thay thế một phần, hai chiều), PREREQUISITE (nền tảng). Độ mạnh = trọng số quan hệ, kỹ năng suy ra bị **hạ 1 level** và độ tin cậy ×0.8. |
| **Domain match** | Hiện có 2 mức: (a) thành phần "lĩnh vực" 10% điểm (ngành của tin có xuất hiện trong ngành học/CV), (b) quan hệ tới kỹ năng ô dù (Android ⇒ Mobile Development). (b) mới có dữ liệu, **chưa được dùng để cộng điểm** (xem §5). |
| **Missing skill** | Kỹ năng của tin có credit < 0.5: không có bằng chứng, hoặc chỉ có bằng chứng yếu (ví dụ iOS suy ra từ Android). Thiếu kỹ năng **bắt buộc** bị trừ 0.12 mỗi kỹ năng, tối đa 0.36. |

**Công thức** (`backend/ai/okf/engine.py`):

```
credit(kỹ năng) = độ_mạnh_bằng_chứng × level_fit(level, level_yêu_cầu)
level_fit = 1 nếu đủ level, ngược lại max(0.2, (level/yêu_cầu)^1.5)
điểm_kỹ_năng = Σ trọng_số × credit / Σ trọng_số          (REQUIRED 1.0, PREFERRED 0.4)
điểm = 0.8 × điểm_kỹ_năng + 0.1 × kinh_nghiệm + 0.1 × lĩnh_vực − min(0.36, 0.12 × số_kỹ_năng_bắt_buộc_thiếu)
```

Level của ứng viên: đã đánh giá (tin cậy 1.0) > bộ câu chưa duyệt (0.8) > tự khai (0.6) > chỉ có trong CV (coi là level 2, tin cậy 0.4).

**Ngưỡng gợi ý:** danh sách "Việc phù hợp nhất" lấy 10 tin điểm cao nhất (không có điểm sàn). Hiển thị: ≥ 70% phù hợp tốt, 40–69% một phần, < 40% cần bổ sung. Một kỹ năng tính là khớp từ credit 0.5.

**Quét skill từ CV:** CV → trích văn bản → tách kỹ năng theo từ điển (`skills` + `skill_aliases`, so khớp không dấu, không phân biệt hoa thường) → lưu `cv_skills` → OKF đọc qua view `v_ai_*`. Vì vậy alias mới ("lập trình android", "cocoa touch", "sửa chữa điện thoại"...) có hiệu lực ngay với CV tải lên sau migration.

## 4. Ví dụ thật: user Android

Hồ sơ: Android, Kotlin, Java, Mobile Development, Firebase, REST API, Git, Mobile UI, Debugging, JSON, Teamwork. Sinh viên CNTT, chưa có kinh nghiệm. Kết quả **chạy bằng `okf/engine.py` (okf-1.1.0)** với 179 quan hệ (136 có sẵn + 43 mới). Hai trường hợp: kỹ năng chỉ có trong CV (level 2) và tự khai level 3.

| Tin | Điểm (CV) | Điểm (tự khai L3) | Khớp | Thiếu / còn yếu |
|---|---|---|---|---|
| Android Developer (Kotlin) | **71.9%** | 84.5% | Android, Kotlin, REST API, Git, Debugging, Firebase | Jetpack Compose (ưu tiên). Android/Kotlin chỉ đạt level 2 so với yêu cầu 3. |
| Flutter Developer | **44.7%** | 48.5% | REST API, Git, Firebase, Mobile UI | Flutter (chỉ suy ra yếu từ Android), Dart |
| Bài toán iOS của prompt (7 kỹ năng đều bắt buộc) | **21.5%** | 27.4% | REST API, Git, Mobile UI | iOS, Swift (suy ra yếu từ Android/Kotlin), Xcode, UIKit |
| iOS Developer (Swift) — tin số 23 | **4.5%** | 8.0% | REST API, Git, Mobile UI, Teamwork | iOS, Swift, Xcode, UIKit. Thêm: yêu cầu level 3 và 12 tháng kinh nghiệm |
| Mobile App Tester | 0% | 0% | — | Mobile Testing, Manual Testing, Jira, English |
| Nhân viên hỗ trợ kỹ thuật thiết bị di động | 0% | 0% | — | Technical Support, Customer Service, Communication |

Lý do hiển thị cho user lấy từ `factors` của engine, ví dụ với tin iOS: "iOS: level 1 có trong CV / yêu cầu 3 (suy ra từ Android, SIMILAR)", "Xcode: thiếu (bắt buộc)", "Thiếu 4 kỹ năng bắt buộc −0.36". Chi tiết từng factor: `matching_examples.json`.

So sánh trước/sau bổ sung ontology cho bài toán iOS: 19.9% → 21.5% (iOS chuyển từ "không có bằng chứng" sang "suy ra yếu từ Android").

**Kỹ năng cần học để chuyển Android → iOS** (từ danh sách thiếu, thứ tự theo quan hệ nền tảng): Swift (đã có nền Kotlin, SIMILAR 0.4) → Xcode → UIKit / SwiftUI (SwiftUI gần Jetpack Compose, SIMILAR 0.5) → iOS (vòng đời app, phát hành App Store).

## 5. Kết luận cho mục tiêu của prompt

Mục tiêu "vẫn gợi ý iOS cho user Android ở mức hợp lý" **chưa đạt với OKF hiện tại, và đó là thiết kế có chủ đích**: OKF không cho kỹ năng thừa bù cho kỹ năng bắt buộc thiếu (docstring `okf/engine.py`: "extra skills cannot buy it back"). iOS Developer đứng sau Android (71.9%) và Flutter (44.7%), điểm 4.5–21.5% tùy tin, nên sẽ ít khi lọt vào top 10.

Có hai hướng. **Đã chọn và làm hướng A (2026-11-25).**

- **A. Mục gợi ý riêng "Cùng lĩnh vực, cần học thêm"** (ĐÃ LÀM: `backend/ai/app/services/adjacent.py`, `/internal/ai/recommend` trả thêm `adjacent`, Core `GET /match/recommended` trả `adjacent`, FE hiện dưới "Việc phù hợp với bạn" ở trang Việc làm). Quy tắc chính xác: lĩnh vực = kỹ năng ô dù có ≥ 2 cạnh IMPLIES trọng số ≥ 0.8 trỏ vào (hiện là Mobile Development, iOS, SQL, Python, Node.js, JavaScript, C#, Machine Learning, Git). Tin được chọn khi nằm ngoài top 10, ứng viên đã khớp ≥ 2 kỹ năng của tin, và có ít nhất một kỹ năng **bắt buộc** còn thiếu thuộc cùng lĩnh vực với hồ sơ. Tối đa 5 tin. dùng quan hệ tới kỹ năng ô dù (Android ⇒ Mobile Development ⇐ iOS) để chọn tin cùng lĩnh vực có ≥ 2 kỹ năng đã khớp, hiển thị riêng dưới "Việc phù hợp nhất" kèm "Bạn còn thiếu" và nút lộ trình học. **Điểm OKF giữ nguyên**, bộ đo OKF/CI không đổi.
- **B. Cộng điểm domain vào OKF**: đổi công thức (okf-1.2), làm điểm iOS tăng nhưng cũng làm sai lệch điểm "phù hợp" mà HR nhìn thấy, phải chạy lại bộ đo và nhãn chấm OKF.
