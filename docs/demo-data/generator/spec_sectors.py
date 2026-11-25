# Multi-sector dictionary (ADR-0008): 10 sector groups, the sector of every skill, new skills for the 9 non-IT
# sectors with aliases, ontology relations inside each sector, and how existing job fields map onto sectors.
# Skill names of the new sectors are Vietnamese (what a Vietnamese CV says); English names go into aliases.
# Aliases are multi-word or unambiguous on purpose: a single generic word ("chẩn đoán", "training", "kpi") would
# turn an IT CV ("chẩn đoán lỗi phần cứng", "đạt KPI") into a CV of another sector.

IT = 'Công nghệ thông tin'
HEALTH = 'Y tế - Dược'
BUSINESS = 'Kinh doanh - Marketing'
FINANCE = 'Kế toán - Tài chính'
EDU = 'Giáo dục - Đào tạo'
ENG = 'Kỹ thuật - Xây dựng'
DESIGN = 'Thiết kế - Sáng tạo'
HR = 'Nhân sự - Hành chính'
LAW = 'Luật - Pháp lý'
HOSP = 'Du lịch - Nhà hàng - Khách sạn'
SECTORS = [IT, HEALTH, BUSINESS, FINANCE, EDU, ENG, DESIGN, HR, LAW, HOSP]

# Existing job_postings.field values (0006/0023/0026) -> sector. Each sector name also maps to itself.
FIELD_SECTORS = {
    'Công nghệ thông tin': IT, 'Phần cứng - Thiết bị CNTT': IT, 'Thiết bị di động': IT,
    'Kinh doanh - Bán hàng': BUSINESS, 'Marketing - Truyền thông': BUSINESS, 'Logistics': BUSINESS,
    'Kế toán - Kiểm toán': FINANCE, 'Thiết kế': DESIGN, 'Nhân sự': HR,
    **{s: s for s in SECTORS},
}

# Sector of the skills that already exist (0002/0009/0023/0026). Not listed = Công nghệ thông tin.
# GENERIC (sector NULL) = useful in every sector, so it never decides which sector a CV belongs to.
GENERIC = ['Communication', 'Teamwork', 'English', 'Problem Solving', 'Time Management', 'Presentation', 'Leadership',
           'Critical Thinking', 'Japanese', 'Korean', 'Chinese', 'Excel', 'PowerPoint', 'Microsoft Word',
           'Customer Service', 'Windows', 'macOS']
EXISTING_SECTOR = {
    BUSINESS: ['Digital Marketing', 'SEO', 'Content Marketing', 'Google Ads', 'Facebook Ads', 'Sales',
               'Import-Export', 'Logistics', 'CRM'],
    FINANCE: ['Accounting', 'Auditing'],
    HR: ['Human Resources', 'Recruitment'],
    DESIGN: ['Photoshop', 'Illustrator', 'Canva'],
}

# (canonical name, category, sector, aliases). sector None = generic.
NEW_SKILLS = [
    # ---- generic
    ('Tin học văn phòng', 'Tool', None, ['microsoft office', 'ms office', 'chứng chỉ mos']),
    ('Đàm phán', 'Soft skill', None, ['kỹ năng đàm phán', 'negotiation', 'thương lượng']),
    ('Quản lý dự án', 'Soft skill', None, ['project management', 'quản lý dự án chung']),
    # ---- Y tế - Dược
    ('Khám chữa bệnh', 'Domain', HEALTH, ['khám bệnh', 'khám và điều trị', 'khám điều trị', 'clinical examination']),
    ('Chẩn đoán lâm sàng', 'Domain', HEALTH, ['chẩn đoán bệnh', 'clinical diagnosis']),
    ('Nội khoa', 'Domain', HEALTH, ['internal medicine', 'bác sĩ nội khoa']),
    ('Nhi khoa', 'Domain', HEALTH, ['pediatrics', 'bác sĩ nhi']),
    ('Lão khoa', 'Domain', HEALTH, ['geriatrics', 'chăm sóc người cao tuổi']),
    ('Chăm sóc giảm nhẹ', 'Domain', HEALTH, ['palliative care', 'y học chăm sóc giảm nhẹ']),
    ('Cơ xương khớp', 'Domain', HEALTH, ['bệnh thấp khớp', 'thấp khớp', 'rheumatology', 'bệnh cơ xương khớp']),
    ('Điều dưỡng', 'Domain', HEALTH, ['nursing', 'chăm sóc người bệnh', 'chăm sóc bệnh nhân', 'điều dưỡng viên']),
    ('Sơ cấp cứu', 'Domain', HEALTH, ['cấp cứu', 'first aid', 'hồi sức cấp cứu', 'hồi sức tim phổi']),
    ('Tiêm chủng', 'Domain', HEALTH, ['tiêm phòng', 'vaccination', 'immunization', 'chương trình tiêm chủng']),
    ('Giáo dục sức khỏe', 'Domain', HEALTH, ['health education', 'truyền thông sức khỏe', 'giáo dục sức khỏe cộng đồng']),
    ('Hồ sơ bệnh án điện tử', 'Tool', HEALTH, ['bệnh án điện tử', 'electronic medical record', 'hồ sơ sức khỏe điện tử',
                                             'hồ sơ chăm sóc sức khỏe']),
    ('Dược lâm sàng', 'Domain', HEALTH, ['clinical pharmacy', 'tư vấn sử dụng thuốc', 'dược sĩ lâm sàng']),
    ('Xét nghiệm y học', 'Domain', HEALTH, ['xét nghiệm', 'kỹ thuật xét nghiệm', 'medical laboratory']),
    ('Kiểm soát nhiễm khuẩn', 'Domain', HEALTH, ['infection control', 'chống nhiễm khuẩn']),
    ('Y tế công cộng', 'Domain', HEALTH, ['public health', 'sức khỏe cộng đồng']),
    ('Chẩn đoán hình ảnh', 'Domain', HEALTH, ['siêu âm', 'x-quang', 'radiology']),
    ('Quản lý dược phẩm', 'Domain', HEALTH, ['quản lý thuốc', 'cấp phát thuốc', 'bán thuốc theo đơn', 'gpp']),
    # ---- Kinh doanh - Marketing
    ('Nghiên cứu thị trường', 'Domain', BUSINESS, ['market research', 'khảo sát thị trường']),
    ('Quản lý thương hiệu', 'Domain', BUSINESS, ['brand management', 'xây dựng thương hiệu']),
    ('Social Media Marketing', 'Domain', BUSINESS, ['quản lý fanpage', 'tiktok marketing', 'social media']),
    ('Phát triển kinh doanh', 'Domain', BUSINESS, ['business development', 'mở rộng thị trường']),
    ('Bán hàng B2B', 'Domain', BUSINESS, ['b2b sales', 'bán hàng doanh nghiệp']),
    ('Quản lý chuỗi cung ứng', 'Domain', BUSINESS, ['supply chain', 'chuỗi cung ứng']),
    ('Thương mại điện tử', 'Domain', BUSINESS, ['e-commerce', 'ecommerce', 'sàn thương mại điện tử', 'vận hành gian hàng']),
    ('Telesales', 'Domain', BUSINESS, ['bán hàng qua điện thoại']),
    ('Quan hệ công chúng', 'Domain', BUSINESS, ['public relations', 'truyền thông báo chí', 'quan hệ báo chí']),
    ('Tổ chức sự kiện', 'Domain', BUSINESS, ['event management', 'tổ chức event', 'mice']),
    ('Chăm sóc khách hàng doanh nghiệp', 'Domain', BUSINESS, ['account management', 'quản lý khách hàng doanh nghiệp']),
    # ---- Kế toán - Tài chính
    ('Kế toán thuế', 'Domain', FINANCE, ['tax accounting', 'khai báo thuế', 'quyết toán thuế', 'kê khai thuế']),
    ('Báo cáo tài chính', 'Domain', FINANCE, ['lập báo cáo tài chính', 'financial reporting', 'financial statements']),
    ('Phân tích tài chính', 'Domain', FINANCE, ['financial analysis', 'phân tích báo cáo tài chính']),
    ('Kế toán quản trị', 'Domain', FINANCE, ['management accounting']),
    ('Phần mềm kế toán MISA', 'Tool', FINANCE, ['misa sme', 'misa amis', 'phần mềm misa']),
    ('IFRS', 'Domain', FINANCE, ['chuẩn mực báo cáo tài chính quốc tế']),
    ('Chuẩn mực kế toán Việt Nam', 'Domain', FINANCE, ['vas', 'chuẩn mực kế toán vn']),
    ('Thẩm định tín dụng', 'Domain', FINANCE, ['credit appraisal', 'thẩm định hồ sơ vay', 'phân tích tín dụng']),
    ('Nghiệp vụ ngân hàng', 'Domain', FINANCE, ['banking operations', 'giao dịch viên ngân hàng', 'ngân hàng bán lẻ']),
    ('Quản lý rủi ro', 'Domain', FINANCE, ['risk management', 'quản trị rủi ro']),
    ('Kiểm soát nội bộ', 'Domain', FINANCE, ['internal control']),
    ('Phân tích đầu tư', 'Domain', FINANCE, ['investment analysis', 'phân tích chứng khoán']),
    # ---- Giáo dục - Đào tạo
    ('Giảng dạy', 'Domain', EDU, ['teaching', 'đứng lớp', 'kinh nghiệm giảng dạy']),
    ('Soạn giáo án', 'Domain', EDU, ['lesson planning', 'thiết kế bài giảng', 'soạn bài giảng']),
    ('Quản lý lớp học', 'Domain', EDU, ['classroom management']),
    ('Giảng dạy tiếng Anh', 'Domain', EDU, ['tesol', 'tefl', 'celta', 'dạy tiếng anh', 'giáo viên tiếng anh']),
    ('Kiểm tra đánh giá học sinh', 'Domain', EDU, ['đánh giá học sinh', 'student assessment', 'ra đề kiểm tra']),
    ('Tư vấn tuyển sinh', 'Domain', EDU, ['tư vấn giáo dục', 'admission counseling', 'tư vấn du học']),
    ('E-learning', 'Tool', EDU, ['thiết kế khóa học trực tuyến', 'moodle', 'learning management system']),
    ('Giáo dục mầm non', 'Domain', EDU, ['early childhood education', 'giáo viên mầm non']),
    ('Tâm lý giáo dục', 'Domain', EDU, ['educational psychology', 'tâm lý học đường']),
    ('Phát triển chương trình học', 'Domain', EDU, ['curriculum development', 'xây dựng chương trình đào tạo']),
    ('Chủ nhiệm lớp', 'Domain', EDU, ['giáo viên chủ nhiệm', 'công tác chủ nhiệm']),
    # ---- Kỹ thuật - Xây dựng
    ('AutoCAD', 'Tool', ENG, ['cad 2d']),
    ('Revit', 'Tool', ENG, ['bim', 'autodesk revit']),
    ('SolidWorks', 'Tool', ENG, []),
    ('Thiết kế kết cấu', 'Domain', ENG, ['structural design', 'tính toán kết cấu']),
    ('Giám sát thi công', 'Domain', ENG, ['giám sát công trình', 'construction supervision']),
    ('Dự toán công trình', 'Domain', ENG, ['bóc tách khối lượng', 'lập dự toán', 'quantity surveying']),
    ('Quản lý dự án xây dựng', 'Domain', ENG, ['construction project management', 'quản lý thi công']),
    ('Hệ thống điện công nghiệp', 'Domain', ENG, ['điện công nghiệp', 'thiết kế hệ thống điện', 'electrical systems']),
    ('PLC', 'Tool', ENG, ['lập trình plc', 'siemens plc']),
    ('Bảo trì máy móc', 'Domain', ENG, ['bảo trì bảo dưỡng', 'bảo trì thiết bị công nghiệp']),
    ('Gia công cơ khí', 'Domain', ENG, ['cnc', 'tiện phay', 'machining']),
    ('An toàn lao động', 'Domain', ENG, ['hse', 'an toàn vệ sinh lao động', 'occupational safety']),
    ('Đọc bản vẽ kỹ thuật', 'Domain', ENG, ['đọc bản vẽ', 'bản vẽ kỹ thuật']),
    ('Quản lý sản xuất', 'Domain', ENG, ['production management', 'lean manufacturing']),
    # ---- Thiết kế - Sáng tạo
    ('Thiết kế đồ họa', 'Domain', DESIGN, ['graphic design', 'graphic designer']),
    ('Nhận diện thương hiệu', 'Domain', DESIGN, ['brand identity', 'thiết kế logo', 'bộ nhận diện']),
    ('Premiere Pro', 'Tool', DESIGN, ['adobe premiere']),
    ('After Effects', 'Tool', DESIGN, ['adobe after effects', 'motion graphics']),
    ('Dựng video', 'Domain', DESIGN, ['video editing', 'biên tập video', 'capcut']),
    ('Nhiếp ảnh', 'Domain', DESIGN, ['photography', 'chụp ảnh sản phẩm']),
    ('Vẽ minh họa', 'Domain', DESIGN, ['digital painting', 'vẽ tranh minh họa']),
    ('Thiết kế 3D', 'Domain', DESIGN, ['3d modeling', 'blender', '3ds max', 'sketchup']),
    ('InDesign', 'Tool', DESIGN, ['adobe indesign', 'dàn trang']),
    ('Thiết kế nội thất', 'Domain', DESIGN, ['interior design']),
    ('Copywriting', 'Domain', DESIGN, ['copywriter', 'viết nội dung quảng cáo']),
    # ---- Nhân sự - Hành chính
    ('Tính lương', 'Domain', HR, ['payroll', 'compensation and benefits', 'tính lương thưởng']),
    ('Bảo hiểm xã hội', 'Domain', HR, ['bhxh', 'thủ tục bảo hiểm xã hội']),
    ('Đào tạo và phát triển nhân sự', 'Domain', HR, ['training and development', 'đào tạo nội bộ']),
    ('Quản lý hiệu suất', 'Domain', HR, ['performance management', 'đánh giá nhân viên']),
    ('Hành chính văn phòng', 'Domain', HR, ['quản trị văn phòng', 'office administration']),
    ('Văn thư lưu trữ', 'Domain', HR, ['soạn thảo văn bản hành chính', 'lưu trữ hồ sơ']),
    ('Quan hệ lao động', 'Domain', HR, ['employee relations']),
    ('Thương hiệu tuyển dụng', 'Domain', HR, ['employer branding']),
    ('HRIS', 'Tool', HR, ['phần mềm quản lý nhân sự']),
    # ---- Luật - Pháp lý
    ('Tư vấn pháp lý', 'Domain', LAW, ['tư vấn pháp luật', 'legal advice']),
    ('Soạn thảo hợp đồng', 'Domain', LAW, ['contract drafting', 'rà soát hợp đồng']),
    ('Luật doanh nghiệp', 'Domain', LAW, ['corporate law']),
    ('Luật lao động', 'Domain', LAW, ['labor law', 'bộ luật lao động']),
    ('Luật đất đai', 'Domain', LAW, ['land law', 'pháp lý bất động sản']),
    ('Sở hữu trí tuệ', 'Domain', LAW, ['intellectual property', 'đăng ký nhãn hiệu']),
    ('Tố tụng', 'Domain', LAW, ['litigation', 'tranh tụng']),
    ('Tuân thủ pháp lý', 'Domain', LAW, ['legal compliance', 'pháp chế doanh nghiệp']),
    ('Luật thương mại', 'Domain', LAW, ['commercial law']),
    ('Nghiên cứu pháp luật', 'Domain', LAW, ['legal research']),
    ('Nghiệp vụ công chứng', 'Domain', LAW, ['notary', 'công chứng viên']),
    # ---- Du lịch - Nhà hàng - Khách sạn
    ('Lễ tân khách sạn', 'Domain', HOSP, ['front office', 'front desk', 'lễ tân']),
    ('Hướng dẫn viên du lịch', 'Domain', HOSP, ['tour guide', 'hướng dẫn du lịch']),
    ('Điều hành tour', 'Domain', HOSP, ['tour operation', 'thiết kế tour']),
    ('Đặt phòng khách sạn', 'Domain', HOSP, ['hotel reservation', 'booking khách sạn']),
    ('Phục vụ nhà hàng', 'Domain', HOSP, ['phục vụ bàn', 'waiter', 'waitress']),
    ('Pha chế', 'Domain', HOSP, ['bartender', 'barista', 'pha chế đồ uống']),
    ('Nấu ăn chuyên nghiệp', 'Domain', HOSP, ['đầu bếp', 'culinary', 'bếp nóng']),
    ('Quản lý buồng phòng', 'Domain', HOSP, ['housekeeping', 'buồng phòng']),
    ('Quản lý nhà hàng', 'Domain', HOSP, ['restaurant management']),
    ('Phần mềm quản lý khách sạn', 'Tool', HOSP, ['opera pms', 'hotel pms']),
    ('Vệ sinh an toàn thực phẩm', 'Domain', HOSP, ['food safety', 'haccp']),
]

# (from, to, relation, weight) — same model as 0016: IMPLIES = knowing A implies part of B, SIMILAR = partial
# substitute both ways, PREREQUISITE = A is the foundation of B.
RELATIONS = [
    # Y tế
    ('Nội khoa', 'Khám chữa bệnh', 'IMPLIES', 0.8), ('Nhi khoa', 'Khám chữa bệnh', 'IMPLIES', 0.8),
    ('Lão khoa', 'Khám chữa bệnh', 'IMPLIES', 0.8), ('Cơ xương khớp', 'Khám chữa bệnh', 'IMPLIES', 0.7),
    ('Chẩn đoán lâm sàng', 'Khám chữa bệnh', 'IMPLIES', 0.6), ('Lão khoa', 'Nội khoa', 'SIMILAR', 0.5),
    ('Chăm sóc giảm nhẹ', 'Lão khoa', 'SIMILAR', 0.4), ('Nội khoa', 'Lão khoa', 'PREREQUISITE', 0.3),
    ('Chẩn đoán lâm sàng', 'Nội khoa', 'PREREQUISITE', 0.3), ('Điều dưỡng', 'Sơ cấp cứu', 'IMPLIES', 0.6),
    ('Sơ cấp cứu', 'Điều dưỡng', 'PREREQUISITE', 0.3), ('Kiểm soát nhiễm khuẩn', 'Điều dưỡng', 'PREREQUISITE', 0.3),
    ('Tiêm chủng', 'Y tế công cộng', 'IMPLIES', 0.5), ('Giáo dục sức khỏe', 'Y tế công cộng', 'IMPLIES', 0.6),
    ('Dược lâm sàng', 'Quản lý dược phẩm', 'SIMILAR', 0.5), ('Xét nghiệm y học', 'Chẩn đoán lâm sàng', 'PREREQUISITE', 0.2),
    ('Chẩn đoán hình ảnh', 'Chẩn đoán lâm sàng', 'PREREQUISITE', 0.2),
    # Kinh doanh - Marketing
    ('Bán hàng B2B', 'Sales', 'IMPLIES', 0.8), ('Telesales', 'Sales', 'IMPLIES', 0.8),
    ('Phát triển kinh doanh', 'Sales', 'IMPLIES', 0.6), ('Social Media Marketing', 'Digital Marketing', 'IMPLIES', 0.8),
    ('Thương mại điện tử', 'Digital Marketing', 'IMPLIES', 0.5), ('Nghiên cứu thị trường', 'Quản lý thương hiệu', 'PREREQUISITE', 0.3),
    ('Quan hệ công chúng', 'Quản lý thương hiệu', 'SIMILAR', 0.4), ('Quản lý chuỗi cung ứng', 'Logistics', 'IMPLIES', 0.8),
    ('Chăm sóc khách hàng doanh nghiệp', 'Customer Service', 'IMPLIES', 0.6), ('Đàm phán', 'Bán hàng B2B', 'PREREQUISITE', 0.3),
    ('Tổ chức sự kiện', 'Quan hệ công chúng', 'SIMILAR', 0.3), ('Content Marketing', 'Social Media Marketing', 'PREREQUISITE', 0.3),
    # Kế toán - Tài chính
    ('Kế toán thuế', 'Accounting', 'IMPLIES', 0.8), ('Kế toán quản trị', 'Accounting', 'IMPLIES', 0.8),
    ('Báo cáo tài chính', 'Accounting', 'IMPLIES', 0.8), ('Phần mềm kế toán MISA', 'Accounting', 'IMPLIES', 0.5),
    ('Chuẩn mực kế toán Việt Nam', 'Báo cáo tài chính', 'PREREQUISITE', 0.4), ('IFRS', 'Báo cáo tài chính', 'IMPLIES', 0.6),
    ('IFRS', 'Chuẩn mực kế toán Việt Nam', 'SIMILAR', 0.4), ('Accounting', 'Kế toán thuế', 'PREREQUISITE', 0.3),
    ('Báo cáo tài chính', 'Phân tích tài chính', 'PREREQUISITE', 0.4), ('Phân tích tài chính', 'Thẩm định tín dụng', 'PREREQUISITE', 0.3),
    ('Phân tích tài chính', 'Phân tích đầu tư', 'SIMILAR', 0.5), ('Kiểm soát nội bộ', 'Auditing', 'SIMILAR', 0.5),
    ('Quản lý rủi ro', 'Thẩm định tín dụng', 'SIMILAR', 0.3), ('Nghiệp vụ ngân hàng', 'Thẩm định tín dụng', 'PREREQUISITE', 0.2),
    # Giáo dục - Đào tạo
    ('Soạn giáo án', 'Giảng dạy', 'PREREQUISITE', 0.4), ('Quản lý lớp học', 'Giảng dạy', 'IMPLIES', 0.5),
    ('Giảng dạy tiếng Anh', 'Giảng dạy', 'IMPLIES', 0.8), ('Giáo dục mầm non', 'Giảng dạy', 'IMPLIES', 0.6),
    ('Chủ nhiệm lớp', 'Quản lý lớp học', 'IMPLIES', 0.8), ('Kiểm tra đánh giá học sinh', 'Giảng dạy', 'IMPLIES', 0.4),
    ('Phát triển chương trình học', 'Soạn giáo án', 'IMPLIES', 0.6), ('E-learning', 'Soạn giáo án', 'SIMILAR', 0.3),
    ('Tâm lý giáo dục', 'Quản lý lớp học', 'PREREQUISITE', 0.3), ('Tâm lý giáo dục', 'Giáo dục mầm non', 'PREREQUISITE', 0.3),
    ('English', 'Giảng dạy tiếng Anh', 'PREREQUISITE', 0.4),
    # Kỹ thuật - Xây dựng
    ('Đọc bản vẽ kỹ thuật', 'AutoCAD', 'PREREQUISITE', 0.4), ('Revit', 'AutoCAD', 'SIMILAR', 0.4),
    ('AutoCAD', 'Thiết kế kết cấu', 'PREREQUISITE', 0.3), ('Giám sát thi công', 'Đọc bản vẽ kỹ thuật', 'IMPLIES', 0.8),
    ('Dự toán công trình', 'Đọc bản vẽ kỹ thuật', 'IMPLIES', 0.8), ('Quản lý dự án xây dựng', 'Giám sát thi công', 'IMPLIES', 0.6),
    ('Quản lý dự án xây dựng', 'Quản lý dự án', 'IMPLIES', 0.8), ('Giám sát thi công', 'An toàn lao động', 'IMPLIES', 0.5),
    ('PLC', 'Hệ thống điện công nghiệp', 'IMPLIES', 0.6), ('Bảo trì máy móc', 'Đọc bản vẽ kỹ thuật', 'IMPLIES', 0.5),
    ('SolidWorks', 'AutoCAD', 'SIMILAR', 0.4), ('Gia công cơ khí', 'Đọc bản vẽ kỹ thuật', 'IMPLIES', 0.6),
    ('Quản lý sản xuất', 'An toàn lao động', 'IMPLIES', 0.4),
    # Thiết kế - Sáng tạo
    ('Photoshop', 'Thiết kế đồ họa', 'IMPLIES', 0.6), ('Illustrator', 'Thiết kế đồ họa', 'IMPLIES', 0.6),
    ('InDesign', 'Thiết kế đồ họa', 'IMPLIES', 0.5), ('Canva', 'Thiết kế đồ họa', 'IMPLIES', 0.3),
    ('Nhận diện thương hiệu', 'Thiết kế đồ họa', 'IMPLIES', 0.8), ('Thiết kế đồ họa', 'Nhận diện thương hiệu', 'PREREQUISITE', 0.4),
    ('Premiere Pro', 'Dựng video', 'IMPLIES', 0.8), ('After Effects', 'Dựng video', 'IMPLIES', 0.6),
    ('Premiere Pro', 'After Effects', 'PREREQUISITE', 0.3), ('Vẽ minh họa', 'Thiết kế đồ họa', 'SIMILAR', 0.4),
    ('Thiết kế 3D', 'Thiết kế nội thất', 'PREREQUISITE', 0.4), ('AutoCAD', 'Thiết kế nội thất', 'PREREQUISITE', 0.3),
    ('Copywriting', 'Content Marketing', 'SIMILAR', 0.5),
    # Nhân sự - Hành chính
    ('Recruitment', 'Human Resources', 'IMPLIES', 0.6), ('Tính lương', 'Human Resources', 'IMPLIES', 0.6),
    ('Bảo hiểm xã hội', 'Tính lương', 'SIMILAR', 0.4), ('Luật lao động', 'Quan hệ lao động', 'PREREQUISITE', 0.4),
    ('Luật lao động', 'Bảo hiểm xã hội', 'PREREQUISITE', 0.3), ('Đào tạo và phát triển nhân sự', 'Human Resources', 'IMPLIES', 0.6),
    ('Quản lý hiệu suất', 'Human Resources', 'IMPLIES', 0.5), ('Thương hiệu tuyển dụng', 'Recruitment', 'IMPLIES', 0.5),
    ('HRIS', 'Human Resources', 'IMPLIES', 0.4), ('Văn thư lưu trữ', 'Hành chính văn phòng', 'IMPLIES', 0.6),
    ('Tin học văn phòng', 'Hành chính văn phòng', 'PREREQUISITE', 0.3),
    # Luật - Pháp lý
    ('Luật doanh nghiệp', 'Tư vấn pháp lý', 'IMPLIES', 0.6), ('Luật lao động', 'Tư vấn pháp lý', 'IMPLIES', 0.5),
    ('Luật đất đai', 'Tư vấn pháp lý', 'IMPLIES', 0.5), ('Luật thương mại', 'Soạn thảo hợp đồng', 'PREREQUISITE', 0.4),
    ('Luật doanh nghiệp', 'Tuân thủ pháp lý', 'PREREQUISITE', 0.4), ('Nghiên cứu pháp luật', 'Tư vấn pháp lý', 'PREREQUISITE', 0.4),
    ('Nghiên cứu pháp luật', 'Tố tụng', 'PREREQUISITE', 0.4), ('Sở hữu trí tuệ', 'Tư vấn pháp lý', 'IMPLIES', 0.5),
    ('Luật thương mại', 'Luật doanh nghiệp', 'SIMILAR', 0.5),
    # Du lịch - Nhà hàng - Khách sạn
    ('Đặt phòng khách sạn', 'Lễ tân khách sạn', 'SIMILAR', 0.5), ('Phần mềm quản lý khách sạn', 'Lễ tân khách sạn', 'IMPLIES', 0.5),
    ('Phần mềm quản lý khách sạn', 'Đặt phòng khách sạn', 'IMPLIES', 0.6), ('Điều hành tour', 'Hướng dẫn viên du lịch', 'SIMILAR', 0.4),
    ('Phục vụ nhà hàng', 'Quản lý nhà hàng', 'PREREQUISITE', 0.4), ('Vệ sinh an toàn thực phẩm', 'Nấu ăn chuyên nghiệp', 'PREREQUISITE', 0.3),
    ('Vệ sinh an toàn thực phẩm', 'Quản lý nhà hàng', 'PREREQUISITE', 0.3), ('Pha chế', 'Phục vụ nhà hàng', 'SIMILAR', 0.3),
    ('Quản lý buồng phòng', 'Lễ tân khách sạn', 'SIMILAR', 0.3), ('English', 'Hướng dẫn viên du lịch', 'PREREQUISITE', 0.3),
]
