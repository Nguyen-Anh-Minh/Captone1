# DATASET_VALIDATION_REPORT

Sinh bởi `docs/demo-data/generator/validate300.py` trên `docs/demo-data/recruitment/jobs-all.json`.
Kết quả: **ĐẠT** (28/28 kiểm tra).

| Kiểm tra | Kết quả | Chi tiết |
|---|---|---|
| Đúng 300 tin | ĐẠT |  |
| jobs-001.json có 50 tin | ĐẠT |  |
| jobs-002.json có 50 tin | ĐẠT |  |
| jobs-003.json có 50 tin | ĐẠT |  |
| jobs-004.json có 50 tin | ĐẠT |  |
| jobs-005.json có 50 tin | ĐẠT |  |
| jobs-006.json có 50 tin | ĐẠT |  |
| Không trùng external_id | ĐẠT |  |
| Không trùng (công ty, tiêu đề) — khóa idempotent của import | ĐẠT |  |
| Không thiếu field bắt buộc | ĐẠT |  |
| job_level thuộc enum job_type (0022) | ĐẠT |  |
| source_type hợp lệ | ĐẠT |  |
| salary_min <= salary_max | ĐẠT |  |
| experience_min <= experience_max | ĐẠT |  |
| deadline sau ngày đăng | ĐẠT |  |
| company_name trỏ đúng công ty trong companies.json (khóa ngoại) | ĐẠT |  |
| Không có kỹ năng ngoài từ điển (0002/0009/0023/0026) | ĐẠT |  |
| Mỗi tin có ít nhất 1 kỹ năng bắt buộc | ĐẠT |  |
| Tin sửa chữa phần cứng không đòi kỹ năng lập trình di động (và ngược lại) | ĐẠT |  |
| Không chứa HTML/script | ĐẠT |  |
| Không lỗi mã hóa tiếng Việt (ký tự thay thế) | ĐẠT |  |
| Không chứa số điện thoại/email cá nhân | ĐẠT |  |
| Mỗi tin mới có nhãn dữ liệu mô phỏng | ĐẠT |  |
| 30 tin của 0023 có ghi chú demo | ĐẠT |  |
| Văn bản không có ";" và không có dòng mở đầu bằng số (web cắt dòng theo các ký tự này) | ĐẠT |  |
| Mỗi công ty có logo hoặc ghi rõ chưa có logo | ĐẠT |  |
| Công ty mới không bị đánh dấu VERIFIED | ĐẠT |  |
| Không có cặp tin cùng công ty, cùng cấp bậc trùng > 80% mô tả | ĐẠT |  |

## Thống kê

### Theo nhóm ngành
| Nhóm | Số tin |
|---|---|
| IT & Software Development | 120 |
| Mobile & Smartphone | 60 |
| Laptop, PC & Hardware | 50 |
| AI, Data & Cybersecurity | 30 |
| IT Support & Infrastructure | 20 |
| Technology Sales & Product | 20 |

### Theo cấp bậc (`job_type`)
| Cấp bậc | Số tin |
|---|---|
| INTERNSHIP | 89 |
| FRESHER | 75 |
| JUNIOR | 75 |
| MIDDLE | 45 |
| SENIOR | 15 |
| PART_TIME | 1 |

### Theo hình thức làm việc
| Hình thức | Số tin |
|---|---|
| Onsite | 245 |
| Hybrid | 49 |
| Remote | 6 |

### Theo loại hợp đồng
| Loại | Số tin |
|---|---|
| Toàn thời gian | 210 |
| Thực tập | 89 |
| Bán thời gian | 1 |

### Theo địa điểm
| Địa điểm | Số tin |
|---|---|
| TP. Hồ Chí Minh | 161 |
| Hà Nội | 62 |
| Đà Nẵng | 39 |
| Hải Phòng | 9 |
| Bắc Ninh | 6 |
| Cần Thơ | 6 |
| Bình Dương | 4 |
| Quảng Ninh | 4 |
| Huế | 3 |
| Nha Trang | 3 |
| Đồng Nai | 3 |

### Theo nguồn
| source_type | Số tin |
|---|---|
| SYNTHETIC_DEMO | 300 |

### Theo công ty
| Công ty | Số tin |
|---|---|
| Axon Active Vietnam | 12 |
| Enclave | 12 |
| FPT Software Đà Nẵng | 12 |
| GEARVN | 11 |
| Thế Giới Di Động | 10 |
| FPT Shop | 9 |
| Phong Vũ | 9 |
| Bkav | 8 |
| CMC Corporation | 8 |
| CellphoneS | 8 |
| DEK Technologies | 8 |
| FPT Telecom | 8 |
| Hoàng Hà Mobile | 8 |
| KMS Technology | 8 |
| MoMo | 8 |
| NashTech | 8 |
| Rikkeisoft | 8 |
| Tiki | 8 |
| VNG | 8 |
| VNPT | 8 |
| Viettel | 8 |
| An Phát Computer | 7 |
| Dell Technologies Việt Nam | 7 |
| MISA | 7 |
| TMA Solutions | 7 |
| ASUS Việt Nam | 6 |
| Acer Việt Nam | 6 |
| Di Động Việt | 6 |
| HACOM | 6 |
| HP Việt Nam | 6 |
| LG Electronics Việt Nam | 6 |
| Lenovo Việt Nam | 6 |
| MSI Việt Nam | 6 |
| Nguyễn Kim | 6 |
| Samsung Việt Nam | 6 |
| Xiaomi Việt Nam | 6 |
| Bosch Việt Nam | 5 |
| OPPO Việt Nam | 5 |
| vivo Việt Nam | 5 |
| Gameloft Việt Nam | 4 |

### 25 kỹ năng xuất hiện nhiều nhất
| Kỹ năng | Số tin |
|---|---|
| Teamwork | 193 |
| Git | 104 |
| English | 88 |
| SQL | 77 |
| Communication | 59 |
| Docker | 51 |
| Python | 48 |
| REST API | 46 |
| TypeScript | 39 |
| Computer Hardware | 35 |
| JavaScript | 35 |
| Networking | 35 |
| Windows | 35 |
| Linux | 34 |
| Hardware Troubleshooting | 29 |
| Technical Support | 26 |
| Presentation | 25 |
| Jira | 24 |
| Customer Service | 21 |
| Java | 21 |
| Manual Testing | 21 |
| HTML | 18 |
| React | 18 |
| Redis | 18 |
| Node.js | 17 |

Tổng số kỹ năng khác nhau được dùng: 118. Từ điển (0002/0009/0023/0026): 161 kỹ năng.
