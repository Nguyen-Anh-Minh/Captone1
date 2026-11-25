# Real companies. Facts (address, size, website, short profile) come from public sources checked on 2026-11-25:
# company websites, TopDev/ITviec/VietnamWorks/CareerViet profiles, FPT newsroom, business registries.
# Logos (migration 0024): files saved by hand from each company's own website into frontend/public/logos.
LOGOS = {"tgdd": "/logos/thegioididong.png", "fptshop": "/logos/fptshop.webp", "cellphones": "/logos/cellphones.webp", "phongvu": "/logos/phongvu.svg", "gearvn": "/logos/gearvn.svg", "hoangha": "/logos/hoanghamobile.svg", "enclave": "/logos/enclave.webp", "axon": "/logos/axonactive.webp"}
# Job postings attached to them are DEMO content written for the capstone, NOT real openings.
DEMO_NOTE = ("Tin tuyển dụng mẫu phục vụ demo đồ án SS-CIP, không phải tin tuyển dụng chính thức của {name}. "
             "Thông tin công ty tóm tắt từ nguồn công khai.")

COMPANIES = [
    dict(key='fsoft', owner='hr.fptsoftware@sscip.local', owner_name='Bộ phận Tuyển dụng FPT Software Đà Nẵng',
         name='FPT Software Đà Nẵng', legal='Công ty TNHH Phần mềm FPT Miền Trung',
         industry='Công nghệ thông tin', size='500+', city='Đà Nẵng',
         address='Tòa nhà FPT Complex, đường Nam Kỳ Khởi Nghĩa, Đà Nẵng',
         website='https://fptsoftware.com',
         description='Đơn vị thành viên của FPT Software tại miền Trung, làm việc tại khu phức hợp FPT Complex (Đà Nẵng). '
                     'Cung cấp dịch vụ phát triển phần mềm, chuyển đổi số và kiểm thử cho khách hàng quốc tế. '
                     'FPT Complex hiện có khoảng 8.000 nhân sự CNTT.',
         sources=['https://dauthau.net/vi/dn/CONG-TY-TNHH-PHAN-MEM-FPT-MIEN-TRUNG/',
                  'https://fpt.com/en/news/fpt-news/da-nang-s-concentrated-it-park-opens-zone-3-accommodating-10,000-employees']),
    dict(key='enclave', owner='hr.enclave@sscip.local', owner_name='Bộ phận Tuyển dụng Enclave',
         name='Enclave', legal='Enclave Vietnam', industry='Công nghệ thông tin', size='201-500', city='Đà Nẵng',
         address='455 Hoàng Diệu, Hải Châu, Đà Nẵng', website='https://enclave.vn',
         description='Công ty phát triển phần mềm theo mô hình Offshore Development Center (ODC), hoạt động tại Đà Nẵng từ năm 2007. '
                     'Đội ngũ hơn 250 kỹ sư, mỗi kỹ sư hoàn thành chương trình Bootcamp của Enclave trước khi vào dự án.',
         sources=['https://enclave.vn/', 'https://itviec.com/nha-tuyen-dung/enclave']),
    dict(key='axon', owner='hr.axonactive@sscip.local', owner_name='Bộ phận Tuyển dụng Axon Active',
         name='Axon Active Vietnam', legal='Công ty TNHH Axon Active Việt Nam', industry='Công nghệ thông tin',
         size='500+', city='Đà Nẵng', address='PVcomBank Building, số 2 đường 30/4, Hải Châu, Đà Nẵng',
         website='https://www.axonactive.com',
         description='Công ty phát triển phần mềm 100% vốn Thụy Sĩ, thành lập năm 2008, có văn phòng tại TP.HCM, Đà Nẵng và Cần Thơ. '
                     'Làm việc theo nhóm Scrum với khách hàng châu Âu, Mỹ và Úc.',
         sources=['https://topdev.vn/companies/axon-active-60469', 'https://business.amchamvietnam.com/list/member/axon-active-63']),
    dict(key='tgdd', owner='hr.thegioididong@sscip.local', owner_name='Bộ phận Tuyển dụng Thế Giới Di Động',
         name='Thế Giới Di Động', legal='Công ty Cổ phần Thế Giới Di Động', industry='Bán lẻ thiết bị di động',
         size='500+', city='TP. Hồ Chí Minh', address='128 Trần Quang Khải, Phường Tân Định, TP. Hồ Chí Minh',
         website='https://www.thegioididong.com',
         description='Chuỗi bán lẻ điện thoại, máy tính bảng, laptop và phụ kiện trên toàn quốc, vận hành website thương mại điện tử '
                     'thegioididong.com, có dịch vụ bảo hành và hỗ trợ kỹ thuật tại hệ thống siêu thị.',
         sources=['https://chogia.vn/ma-so-thue/doanh-nghiep/0303217354', 'https://www.thegioididong.com/tos']),
    dict(key='fptshop', owner='hr.fptshop@sscip.local', owner_name='Bộ phận Tuyển dụng FPT Shop',
         name='FPT Shop', legal='Công ty Cổ phần Bán lẻ Kỹ thuật số FPT', industry='Bán lẻ thiết bị công nghệ',
         size='500+', city='TP. Hồ Chí Minh', address='261 - 263 Khánh Hội, Phường Vĩnh Hội, TP. Hồ Chí Minh',
         website='https://fptshop.com.vn',
         description='Chuỗi bán lẻ điện thoại, máy tính bảng, laptop, phụ kiện và dịch vụ công nghệ thuộc Tập đoàn FPT, '
                     'thành lập năm 2007, hệ thống hơn 600 cửa hàng trên toàn quốc.',
         sources=['https://fptshop.com.vn/ho-tro/gioi-thieu', 'https://fptshop.com.vn/cua-hang/an-giang']),
    dict(key='cellphones', owner='hr.cellphones@sscip.local', owner_name='Bộ phận Tuyển dụng CellphoneS',
         name='CellphoneS', legal='Hệ thống CellphoneS', industry='Bán lẻ và sửa chữa thiết bị di động',
         size='500+', city='TP. Hồ Chí Minh', address='350 - 352 Võ Văn Kiệt, Phường Cô Giang, TP. Hồ Chí Minh',
         website='https://cellphones.com.vn',
         description='Hệ thống bán lẻ và sửa chữa sản phẩm công nghệ gồm các công ty thành viên CellphoneS, Điện thoại vui, Smedia '
                     'và chuỗi trung tâm bảo hành Apple AASP, quy mô hơn 2.000 nhân viên.',
         sources=['https://cellphones.com.vn/gioi-thieu-cellphones',
                  'https://careerviet.vn/vi/nha-tuyen-dung/cellphones-he-thong-ban-le-dien-thoai-di-dong-laptop-va-cac-san-pham-cong-nghe-toan-quoc.35A73E64.html']),
    dict(key='phongvu', owner='hr.phongvu@sscip.local', owner_name='Bộ phận Tuyển dụng Phong Vũ',
         name='Phong Vũ', legal='Công ty Cổ phần Thương mại - Dịch vụ Phong Vũ', industry='Bán lẻ máy tính, laptop',
         size='500+', city='TP. Hồ Chí Minh', address='Tầng 5, 117-119-121 Nguyễn Du, Phường Bến Thành, TP. Hồ Chí Minh',
         website='https://phongvu.vn',
         description='Nhà bán lẻ máy tính, laptop, thiết bị văn phòng và gaming gear, khởi đầu từ cửa hàng máy tính năm 1997 '
                     'và thành lập công ty cổ phần năm 2007, phục vụ khách hàng cá nhân và doanh nghiệp trên toàn quốc.',
         sources=['https://www.careerlink.vn/en/company/cong-ty-cp-tm-dv-phong-vu/29607',
                  'https://www.emis.cn/php/company-profile/VN/Phong_Vu_Trading_-_Service_Corporation__Cong_Ty_Co_Phan_Thuong_Mai_-_Dich_Vu_Phong_Vu__en_9253670.html']),
    dict(key='gearvn', owner='hr.gearvn@sscip.local', owner_name='Bộ phận Tuyển dụng GEARVN',
         name='GEARVN', legal='Công ty TNHH Thương mại GEARVN', industry='Bán lẻ máy tính, laptop',
         size='201-500', city='TP. Hồ Chí Minh', address='78-80-82 Hoàng Hoa Thám, Phường Bảy Hiền, TP. Hồ Chí Minh',
         website='https://gearvn.com',
         description='Thành lập năm 2015, chuyên PC lắp ráp, laptop, màn hình và gaming gear, hệ thống showroom tại TP.HCM và Hà Nội.',
         sources=['https://gearvn.com/pages/he-thong-cua-hang-gearvn', 'https://aniday.com/vi/company/gearvn-10730']),
    dict(key='hoangha', owner='hr.hoanghamobile@sscip.local', owner_name='Bộ phận Tuyển dụng Hoàng Hà Mobile',
         name='Hoàng Hà Mobile', legal='Công ty Cổ phần Xây dựng và Đầu tư Thương mại Hoàng Hà',
         industry='Bán lẻ thiết bị di động', size='500+', city='Hà Nội', address='Hà Nội (trụ sở chính)',
         website='https://hoanghamobile.com',
         description='Chuỗi bán lẻ điện thoại, máy tính bảng, laptop và phụ kiện chính hãng, nhà bán lẻ ủy quyền của Apple '
                     'tại Việt Nam từ năm 2020, mạng lưới hơn 100 chi nhánh trên cả nước.',
         sources=['https://hoanghamobile.com/gioi-thieu-cong-ty',
                  'https://stockbiz.vn/tin-tuc/hoang-ha-mobile-doanh-thu-lon-nhung-lai-nho-no-gap-9-lan-von-chu-so-huu/28341429']),
]
