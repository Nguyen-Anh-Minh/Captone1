# MATCHING_EVALUATION_REPORT

Chạy bằng engine thật `backend/ai/okf/engine.py` (okf-1.1.0) và luật `app/services/adjacent.py` trên 300 tin, ontology 212 quan hệ (136 của 0016 + 0023 + 0026). Sinh bởi `generator/eval300.py`, kết quả thô: `matching-eval.json`.

**Giới hạn đọc kết quả:** ứng viên là **giả lập**. Nhãn "liên quan" là nhóm nghề mỗi persona nhắm tới, do người viết script đặt trước khi chạy, **không phải người chấm** → Precision/Recall/NDCG chỉ mang tính tham khảo (self-labelled). Độ trễ là riêng lời gọi engine, không gồm DB/mạng. Kỹ năng của persona lấy mức "chỉ có trong CV" (level 2, độ tin cậy 0.4) như CV thật chưa làm bài đánh giá.

## Tổng hợp

| Chỉ số | Giá trị |
|---|---|
| Precision@5 trung bình (self-labelled) | 0.97 |
| NDCG@10 trung bình (self-labelled) | 0.84 |
| Tỉ lệ tin ngoài nhóm trong top 5 (false positive, self-labelled) | 0.03 |
| Recommendation coverage (tin xuất hiện trong top 10 của ít nhất 1 persona) | 35% |
| Required Skill Violation Rate (top 5 có thiếu ≥ 1 kỹ năng bắt buộc) | 5% |
| Độ trễ engine p50 / p95 (3600 lời gọi) | 0.542 ms / 0.816 ms |

## Theo persona

| Persona | P@5 | R@5 | NDCG@10 | Top 5 (nhóm nghề, điểm, loại đề xuất) | Kỹ năng không nhận diện được |
|---|---|---|---|---|---|
| android_dev | 1.00 | 1.00 | 0.73 | Thực tập sinh Android Developer — OPPO Việt Nam (android, 0.88, DIRECT_MATCH)<br>Junior Android Developer — Samsung Việt Nam (android, 0.78, DIRECT_MATCH)<br>Fresher Kotlin Developer — TMA Solutions (kotlin, 0.77, DIRECT_MATCH)<br>Fresher Kotlin Developer — Viettel (kotlin, 0.77, DIRECT_MATCH)<br>Android Developer (Kotlin) — Thế Giới Di Động (android, 0.72, DIRECT_MATCH) | — |
| ios_dev | 1.00 | 1.00 | 0.80 | Fresher iOS Developer — Samsung Việt Nam (ios, 0.94, DIRECT_MATCH)<br>Thực tập sinh Swift Developer — Bkav (swiftdev, 0.85, DIRECT_MATCH)<br>Fresher Swift Developer — Enclave (swiftdev, 0.85, DIRECT_MATCH)<br>iOS Developer (Swift) — Thế Giới Di Động (ios, 0.69, DIRECT_MATCH)<br>iOS Developer — Xiaomi Việt Nam (ios, 0.63, DIRECT_MATCH) | — |
| react_fe | 1.00 | 1.00 | 1.00 | Thực tập sinh Frontend Developer (ReactJS) — FPT Software Đà Nẵng (frontend, 1.00, DIRECT_MATCH)<br>Thực tập sinh Frontend Developer (ReactJS) — Viettel (frontend, 0.95, DIRECT_MATCH)<br>Fresher Frontend Developer (VueJS) — CMC Corporation (frontend, 0.88, DIRECT_MATCH)<br>Thực tập sinh Frontend Developer (VueJS) — Viettel (frontend, 0.88, DIRECT_MATCH)<br>Thực tập sinh React Developer — NashTech (react, 0.81, DIRECT_MATCH) | — |
| java_be | 1.00 | 1.00 | 0.73 | Thực tập sinh Backend Developer (Java Spring Boot) — Enclave (backend, 0.90, DIRECT_MATCH)<br>Fresher Backend Developer (Java Spring Boot) — Axon Active Vietnam (backend, 0.90, DIRECT_MATCH)<br>Thực tập sinh Java Developer — MISA (java, 0.88, DIRECT_MATCH)<br>Thực tập sinh Java Developer — LG Electronics Việt Nam (java, 0.88, DIRECT_MATCH)<br>Thực tập sinh Java Developer — Bkav (java, 0.88, DIRECT_MATCH) | — |
| data_analyst | 1.00 | 1.00 | 0.83 | Fresher Data Analyst — HACOM (da, 0.92, DIRECT_MATCH)<br>Fresher Data Analyst — Nguyễn Kim (da, 0.92, DIRECT_MATCH)<br>Thực tập sinh Data Analyst — Hoàng Hà Mobile (daintern, 0.90, DIRECT_MATCH)<br>Thực tập sinh Data Analyst — An Phát Computer (daintern, 0.90, DIRECT_MATCH)<br>Data Analyst — Thế Giới Di Động (da, 0.86, DIRECT_MATCH) | — |
| ml_student | 1.00 | 1.00 | 1.00 | Thực tập sinh AI — Tiki (aiintern, 0.89, DIRECT_MATCH)<br>Thực tập sinh AI — Bkav (aiintern, 0.89, DIRECT_MATCH)<br>Junior AI Engineer — NashTech (aieng, 0.75, DIRECT_MATCH)<br>AI Engineer — VNPT (aieng, 0.49, RELATED_OPPORTUNITY)<br>Junior NLP Engineer — DEK Technologies (nlp, 0.48, RELATED_OPPORTUNITY) | — |
| laptop_tech | 1.00 | 1.00 | 1.00 | Thực tập sinh Kỹ thuật viên sửa chữa laptop — Thế Giới Di Động (laptoprepair, 0.92, DIRECT_MATCH)<br>Kỹ thuật viên phần cứng máy tính (lắp ráp PC) — GEARVN (pcassembly, 0.91, DIRECT_MATCH)<br>Thực tập sinh Chuyên viên chẩn đoán máy tính — MSI Việt Nam (pcdiag, 0.89, DIRECT_MATCH)<br>Chuyên viên chẩn đoán máy tính - Fresher — ASUS Việt Nam (pcdiag, 0.89, DIRECT_MATCH)<br>Thực tập sinh Chuyên viên chẩn đoán máy tính — Di Động Việt (pcdiag, 0.89, DIRECT_MATCH) | — |
| phone_tech | 1.00 | 1.00 | 0.79 | Kỹ thuật viên sửa chữa smartphone — CellphoneS (phonerepair, 1.00, DIRECT_MATCH)<br>Kỹ thuật viên sửa chữa smartphone - Fresher — Xiaomi Việt Nam (phonerepair, 0.92, DIRECT_MATCH)<br>Thực tập sinh Kỹ thuật viên sửa chữa smartphone — Thế Giới Di Động (phonerepair, 0.92, DIRECT_MATCH)<br>Thực tập sinh Kỹ thuật viên sửa chữa smartphone — An Phát Computer (phonerepair, 0.92, DIRECT_MATCH)<br>Chuyên viên chẩn đoán thiết bị di động - Fresher — CellphoneS (diag, 0.77, DIRECT_MATCH) | — |
| helpdesk | 0.80 | 0.80 | 0.63 | Fresher IT Support Specialist — MSI Việt Nam (itsupport, 0.92, DIRECT_MATCH)<br>Fresher IT Support Specialist — HACOM (itsupport, 0.92, DIRECT_MATCH)<br>Thực tập sinh IT Helpdesk — Phong Vũ (helpdesk, 0.90, DIRECT_MATCH)<br>Fresher IT Helpdesk — Thế Giới Di Động (helpdesk, 0.90, DIRECT_MATCH)<br>Nhân viên hỗ trợ kỹ thuật thiết bị di động — Thế Giới Di Động (androidsupport, 0.86, DIRECT_MATCH) | — |
| devops | 1.00 | 1.00 | 0.83 | Fresher DevOps Engineer — Rikkeisoft (devops, 0.87, DIRECT_MATCH)<br>Junior DevOps Engineer — CMC Corporation (devops, 0.76, DIRECT_MATCH)<br>DevOps Engineer — FPT Software Đà Nẵng (devops, 0.70, DIRECT_MATCH)<br>Junior Cloud Engineer — Enclave (cloud, 0.53, RELATED_OPPORTUNITY)<br>Junior Cloud Engineer — VNG (cloud, 0.53, RELATED_OPPORTUNITY) | — |
| security | 0.80 | 0.80 | 0.98 | Thực tập sinh Information Security — MoMo (secintern, 0.89, DIRECT_MATCH)<br>Thực tập sinh Information Security — NashTech (secintern, 0.89, DIRECT_MATCH)<br>Fresher Cybersecurity Analyst — MISA (secanalyst, 0.83, DIRECT_MATCH)<br>Fresher Cybersecurity Analyst — Enclave (secanalyst, 0.83, DIRECT_MATCH)<br>Thực tập sinh IT Operations — KMS Technology (itops, 0.77, DIRECT_MATCH) | — |
| tech_sales | 1.00 | 1.00 | 0.80 | Thực tập sinh Tư vấn bán hàng công nghệ — CellphoneS (techsales, 1.00, DIRECT_MATCH)<br>Thực tập sinh Chuyên viên bán hàng laptop — HP Việt Nam (laptopsales, 1.00, DIRECT_MATCH)<br>Tư vấn bán hàng công nghệ - Fresher — An Phát Computer (techsales, 1.00, DIRECT_MATCH)<br>Thực tập sinh Chuyên viên bán hàng laptop — Acer Việt Nam (laptopsales, 1.00, DIRECT_MATCH)<br>Thực tập sinh Chuyên viên bán hàng smartphone — FPT Shop (phonesales, 0.92, DIRECT_MATCH) | — |

## Ca Android → 8 vị trí (engine thật, loại đề xuất theo luật PROPOSED)

Hồ sơ: Android Development, Kotlin, Java, Android SDK, Android Studio, Firebase, REST API, Git, Mobile UI, Mobile App Debugging, Object-oriented Programming → chuẩn hóa thành: Android, Kotlin, Java, Android Studio, Firebase, REST API, Git, Mobile UI, Debugging, OOP.

| Vị trí | Tin đại diện | Điểm OKF | Khớp trực tiếp | Liên quan / chuyển đổi (qua ontology) | Thiếu bắt buộc | Thiếu ưu tiên | Lĩnh vực chung | Kinh nghiệm | Loại |
|---|---|---|---|---|---|---|---|---|---|
| Android Developer | Android Developer (Kotlin) — Thế Giới Di Động (SSCIP-DEMO-0022) | 0.719 | Android, Kotlin, REST API, Git, Debugging, Firebase | — | — | Jetpack Compose | Git, Mobile Development | Kinh nghiệm 0/12 tháng | DIRECT_MATCH |
| iOS Developer | iOS Developer (Swift) — Thế Giới Di Động (SSCIP-DEMO-0023) | 0.011 | REST API, Git, Mobile UI | iOS ← Android (SIMILAR, credit 0.08)<br>Swift ← Kotlin (SIMILAR, credit 0.08)<br>Xcode ← Android Studio (SIMILAR, credit 0.1414) | iOS, Swift, Xcode, UIKit | Teamwork | Mobile Development | Kinh nghiệm 0/12 tháng | RELATED_OPPORTUNITY |
| Flutter Developer | Junior Flutter Developer — CellphoneS (SSCIP-DEMO-0185) | 0.310 | REST API, Git, Firebase, Mobile UI | Flutter ← Android (SIMILAR, credit 0.1237) | Flutter, Dart | Teamwork | Git, Mobile Development | Kinh nghiệm 0/12 tháng | RELATED_OPPORTUNITY |
| React Native Developer | Fresher React Native Developer — CMC Corporation (SSCIP-DEMO-0148) | 0.268 | REST API, Git | — | React Native, JavaScript | TypeScript, Redux, Teamwork | Git, Mobile Development | Không yêu cầu kinh nghiệm | RELATED_OPPORTUNITY |
| Mobile App Tester | Mobile App Tester — Enclave (SSCIP-DEMO-0025) | 0.000 | — | — | Mobile Testing, Manual Testing, Jira, English | Appium, Postman | — | Không yêu cầu kinh nghiệm | NOT_RECOMMENDED |
| Mobile Technical Support | Nhân viên hỗ trợ kỹ thuật thiết bị di động — Thế Giới Di Động (SSCIP-DEMO-0028) | 0.000 | — | — | Technical Support, Customer Service, Communication | Hardware Troubleshooting | — | Không yêu cầu kinh nghiệm | NOT_RECOMMENDED |
| Smartphone Repair Technician | Kỹ thuật viên sửa chữa smartphone — CellphoneS (SSCIP-DEMO-0026) | 0.000 | — | — | Smartphone Repair, Soldering, Hardware Troubleshooting | Customer Service | — | Không yêu cầu kinh nghiệm | NOT_RECOMMENDED |
| Laptop Repair Technician | Kỹ thuật viên sửa chữa laptop — HP Việt Nam (SSCIP-DEMO-0210) | 0.000 | — | — | Laptop Repair, Hardware Troubleshooting, Windows | Soldering, Teamwork | — | Kinh nghiệm 0/12 tháng | NOT_RECOMMENDED |

## Test case

| Ca kiểm thử | Kết quả | Chi tiết |
|---|---|---|
| Alias: JS = JavaScript, TS = TypeScript, ReactJS = React, NodeJS = Node.js, Postgres = PostgreSQL | ĐẠT |  |
| Tiếng Việt: "Lập trình Android" = Android, "Lập trình ứng dụng di động" = Mobile Development | ĐẠT |  |
| Tiếng Việt: "Sửa chữa laptop" = Laptop Repair, "Sửa chữa điện thoại" = Smartphone Repair | ĐẠT |  |
| Android và iOS không phải alias của nhau | ĐẠT |  |
| Android → Android Developer là DIRECT_MATCH hoặc điểm cao nhất trong 8 vị trí | ĐẠT | 0.7191 |
| Android → iOS: Swift/Xcode không được tính là đã có | ĐẠT | ['iOS', 'Swift', 'Xcode', 'UIKit'] |
| Android → Smartphone Repair: NOT_RECOMMENDED (phần mềm ≠ sửa chữa phần cứng) | ĐẠT | NOT_RECOMMENDED |
| Kỹ thuật viên sửa điện thoại không được gợi ý việc lập trình di động trong top 5 | ĐẠT |  |
| Laptop Repair → nghề phần cứng PC/laptop trong top 5 | ĐẠT | ['laptoprepair', 'pcassembly', 'pcdiag'] |
| Tin hết hạn: dataset không chứa tin có deadline trước ngày đăng | ĐẠT |  |
| Tin không có kỹ năng: engine không lỗi, chỉ chấm kinh nghiệm + lĩnh vực | ĐẠT | 0.2 |
| Việc không liên quan (Sales → Firmware) điểm thấp < 0.2 | ĐẠT | 0.0 |

Các ca "Duplicate Import", "Invalid JSON", "Invalid Foreign Key", "Missing Company Logo" được kiểm ở `validate300.py` (DATASET_VALIDATION_REPORT.md) và ở migration 0026 (bỏ qua tin trùng theo công ty + tiêu đề, dừng nếu thiếu công ty hoặc kỹ năng).

