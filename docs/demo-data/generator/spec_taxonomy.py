"""Universal career taxonomy and knowledge base (MASTER PROMPT ADDENDUM §3–§6), input of gen_taxonomy.py → migration 0032.

Written from the industries, job fields, job titles and job skills that exist in the database on 2026-11-27
(docs/audit/INDUSTRY_COVERAGE.md). Rows are tagged source = CURATED_AI: written with AI help, used at once, listed for
Admin review (docs/UNIVERSAL_CAREER_TAXONOMY.md §5). Industries without jobs in the database (agriculture, energy, …)
are NOT invented here: Admin adds them from the knowledge-management screen.

Relation semantics (unchanged engine, docs/evaluation/SCORING_METHODOLOGY.md):
  IMPLIES a→b (w)   knowing a is partial evidence of b      → RELATED_SKILL      ("liên quan", amber)
  SIMILAR a~b (w)   a can be transferred to b               → TRANSFERABLE_SKILL ("liên quan", amber)
  PREREQUISITE a→b  a is a foundation to learn b            → learning roadmap only, never proof of b
  alias             same skill, another name                → ALIAS_MATCH        ("phù hợp", green)
  same career node  same domain/specialization              → SAME_DOMAIN: search expansion only, no score
Two terms of one field are related, not aliases, unless they truly name the same skill (§6).
"""

LOGISTICS = 'Logistics - Chuỗi cung ứng'

# name, English name, AI content must be reviewed before it is served (§13)
INDUSTRIES = [
    ('Công nghệ thông tin', 'Information Technology', False),
    ('Y tế - Dược', 'Healthcare & Pharmacy', True),
    ('Kinh doanh - Marketing', 'Business & Marketing', False),
    ('Kế toán - Tài chính', 'Accounting & Finance', True),
    ('Giáo dục - Đào tạo', 'Education & Training', False),
    ('Kỹ thuật - Xây dựng', 'Engineering & Construction', False),
    ('Thiết kế - Sáng tạo', 'Design & Creative', False),
    ('Nhân sự - Hành chính', 'Human Resources & Administration', False),
    ('Luật - Pháp lý', 'Law & Legal', True),
    ('Du lịch - Nhà hàng - Khách sạn', 'Hospitality & Tourism', False),
    (LOGISTICS, 'Logistics & Supply Chain', False),
]

# Job field "Logistics" was filed under Kinh doanh - Marketing in 0028; it is its own industry (§4.11).
FIELD_MOVES = [('Logistics', LOGISTICS)]
SKILL_SECTOR_MOVES = [('Logistics', LOGISTICS), ('Import-Export', LOGISTICS), ('Quản lý chuỗi cung ứng', LOGISTICS)]

# An alias that names a different skill (§6: geriatric care ≠ geriatrics): move it to the right skill.
ALIAS_MOVES = [
    ('chăm sóc người cao tuổi', 'Lão khoa', 'Chăm sóc người cao tuổi'),
    ('hồi sức cấp cứu', 'Sơ cấp cứu', 'Hồi sức cấp cứu'),  # emergency medicine ≠ first aid
    ('tư vấn sử dụng thuốc', 'Dược lâm sàng', 'Tư vấn sử dụng thuốc'),
    ('siêu âm', 'Chẩn đoán hình ảnh', 'Siêu âm'),
    ('gpp', 'Quản lý dược phẩm', 'Thực hành tốt nhà thuốc (GPP)'),
    ('motion graphics', 'After Effects', 'Motion Graphics'),  # a discipline, not the tool
    ('sketchup', 'Thiết kế 3D', 'SketchUp'),
    ('bim', 'Revit', 'BIM'),  # a method, Revit is one tool for it
    ('cnc', 'Gia công cơ khí', 'CNC'),
    ('lean manufacturing', 'Quản lý sản xuất', 'Lean Manufacturing'),
    ('thiết kế hệ thống điện', 'Hệ thống điện công nghiệp', 'Thiết kế điện'),
    ('thiết kế bài giảng', 'Soạn giáo án', 'Thiết kế bài giảng'),
    ('compensation and benefits', 'Tính lương', 'Lương thưởng phúc lợi (C&B)'),  # payroll is one part of C&B
]

# name, category, industry (None = every industry), aliases (Vietnamese with accents and English; the engine folds
# accents itself, so "ke toan cong no" needs no separate alias)
NEW_SKILLS = [
    # --- Công nghệ thông tin
    ('IoT', 'Domain', 'Công nghệ thông tin', ['internet of things', 'internet vạn vật']),
    ('Arduino', 'Tool', 'Công nghệ thông tin', []),
    ('Vi điều khiển', 'Domain', 'Công nghệ thông tin', ['microcontroller', 'lập trình vi điều khiển', 'stm32', 'esp32']),
    ('Quản trị mạng', 'Domain', 'Công nghệ thông tin', ['network administration', 'network administrator', 'quản trị hệ thống mạng']),
    # --- Y tế - Dược
    ('Chăm sóc người cao tuổi', 'Domain', 'Y tế - Dược', ['geriatric care', 'chăm sóc bệnh nhân cao tuổi', 'elderly care']),
    ('Ngoại khoa', 'Domain', 'Y tế - Dược', ['general surgery', 'bác sĩ ngoại khoa', 'phẫu thuật tổng quát']),
    ('Hồi sức cấp cứu', 'Domain', 'Y tế - Dược', ['emergency medicine', 'hồi sức tích cực', 'icu']),
    ('Tim mạch', 'Domain', 'Y tế - Dược', ['cardiology', 'nội tim mạch']),
    ('Chăm sóc vết thương', 'Domain', 'Y tế - Dược', ['wound care', 'thay băng vết thương']),
    ('Theo dõi dấu hiệu sinh tồn', 'Domain', 'Y tế - Dược', ['vital signs monitoring', 'đo dấu hiệu sinh tồn']),
    ('Tư vấn sử dụng thuốc', 'Domain', 'Y tế - Dược', ['medication counseling', 'tư vấn thuốc']),
    ('Thực hành tốt nhà thuốc (GPP)', 'Domain', 'Y tế - Dược', ['good pharmacy practice']),
    ('Bào chế dược phẩm', 'Domain', 'Y tế - Dược', ['pharmaceutical formulation', 'bào chế thuốc']),
    ('Siêu âm', 'Domain', 'Y tế - Dược', ['ultrasound', 'siêu âm chẩn đoán']),
    ('Phục hồi chức năng', 'Domain', 'Y tế - Dược', ['rehabilitation', 'phcn']),
    ('Vật lý trị liệu', 'Domain', 'Y tế - Dược', ['physiotherapy', 'physical therapy']),
    ('Quản lý bệnh viện', 'Domain', 'Y tế - Dược', ['hospital management', 'quản trị bệnh viện']),
    # --- Kế toán - Tài chính
    ('Kế toán tổng hợp', 'Domain', 'Kế toán - Tài chính', ['general accounting', 'general accountant', 'kế toán viên tổng hợp']),
    ('Kế toán công nợ', 'Domain', 'Kế toán - Tài chính', ['quản lý công nợ', 'theo dõi công nợ', 'đối chiếu công nợ']),
    ('Công nợ phải thu', 'Domain', 'Kế toán - Tài chính', ['accounts receivable', 'ar accounting', 'kế toán công nợ phải thu']),
    ('Công nợ phải trả', 'Domain', 'Kế toán - Tài chính', ['accounts payable', 'ap accounting', 'kế toán công nợ phải trả']),
    ('Kế toán tài chính', 'Domain', 'Kế toán - Tài chính', ['financial accounting']),
    ('Kế toán giá thành', 'Domain', 'Kế toán - Tài chính', ['cost accounting', 'tính giá thành']),
    ('Lập ngân sách', 'Domain', 'Kế toán - Tài chính', ['budgeting', 'quản lý ngân sách', 'budget management']),
    ('Hoạch định tài chính', 'Domain', 'Kế toán - Tài chính', ['financial planning', 'kế hoạch tài chính']),
    ('Mô hình tài chính', 'Domain', 'Kế toán - Tài chính', ['financial modeling', 'financial modelling']),
    ('Tư vấn bảo hiểm', 'Domain', 'Kế toán - Tài chính', ['insurance consulting', 'tư vấn tài chính bảo hiểm']),
    ('Phần mềm kế toán', 'Tool', 'Kế toán - Tài chính', ['accounting software', 'fast accounting', 'bravo', 'sap fico']),
    # --- Kinh doanh - Marketing
    ('SEM', 'Domain', 'Kinh doanh - Marketing', ['search engine marketing', 'quảng cáo tìm kiếm']),
    ('Quảng cáo trực tuyến', 'Domain', 'Kinh doanh - Marketing', ['digital advertising', 'paid media', 'online advertising', 'chạy quảng cáo']),
    ('Performance Marketing', 'Domain', 'Kinh doanh - Marketing', ['marketing hiệu suất']),
    ('Email Marketing', 'Domain', 'Kinh doanh - Marketing', []),
    ('Google Analytics', 'Tool', 'Kinh doanh - Marketing', ['ga4']),
    ('Marketing Analytics', 'Domain', 'Kinh doanh - Marketing', ['phân tích marketing', 'đo lường marketing']),
    ('Quản lý bán lẻ', 'Domain', 'Kinh doanh - Marketing', ['retail management', 'quản lý cửa hàng', 'store management']),
    # --- Logistics - Chuỗi cung ứng
    ('Quản lý kho', 'Domain', LOGISTICS, ['warehouse management', 'thủ kho', 'vận hành kho']),
    ('Quản lý tồn kho', 'Domain', LOGISTICS, ['inventory management', 'kiểm soát tồn kho', 'inventory control']),
    ('Mua hàng', 'Domain', LOGISTICS, ['procurement', 'purchasing', 'thu mua']),
    ('Giao nhận vận tải', 'Domain', LOGISTICS, ['freight forwarding', 'forwarder', 'giao nhận hàng hóa']),
    ('Điều phối vận tải', 'Domain', LOGISTICS, ['transportation management', 'điều phối xe', 'dispatching']),
    ('Khai báo hải quan', 'Domain', LOGISTICS, ['customs declaration', 'thủ tục hải quan', 'customs clearance']),
    ('Hoạch định nhu cầu', 'Domain', LOGISTICS, ['demand planning', 'dự báo nhu cầu', 'demand forecasting']),
    ('Phần mềm quản lý kho (WMS)', 'Tool', LOGISTICS, ['wms', 'warehouse management system']),
    # --- Thiết kế - Sáng tạo
    ('UI Design', 'Domain', 'Thiết kế - Sáng tạo', ['thiết kế giao diện người dùng', 'user interface design', 'thiết kế giao diện']),
    ('UX Design', 'Domain', 'Thiết kế - Sáng tạo', ['thiết kế trải nghiệm người dùng', 'user experience design']),
    ('UX Research', 'Domain', 'Thiết kế - Sáng tạo', ['nghiên cứu người dùng', 'user research']),
    ('Prototyping', 'Domain', 'Thiết kế - Sáng tạo', ['làm prototype', 'thiết kế prototype']),
    ('Usability Testing', 'Domain', 'Thiết kế - Sáng tạo', ['kiểm thử khả năng sử dụng']),
    ('Adobe XD', 'Tool', 'Thiết kế - Sáng tạo', ['xd']),
    ('Typography', 'Domain', 'Thiết kế - Sáng tạo', ['nghệ thuật chữ', 'kiểu chữ']),
    ('Motion Graphics', 'Domain', 'Thiết kế - Sáng tạo', ['đồ họa chuyển động', 'motion design']),
    ('Hoạt hình', 'Domain', 'Thiết kế - Sáng tạo', ['animation', 'diễn hoạt']),
    ('SketchUp', 'Tool', 'Thiết kế - Sáng tạo', []),
    # --- Kỹ thuật - Xây dựng
    ('BIM', 'Domain', 'Kỹ thuật - Xây dựng', ['building information modeling', 'mô hình thông tin công trình']),
    ('ETABS', 'Tool', 'Kỹ thuật - Xây dựng', ['sap2000', 'phần mềm phân tích kết cấu']),
    ('Thiết kế kiến trúc', 'Domain', 'Kỹ thuật - Xây dựng', ['architectural design', 'kiến trúc sư']),
    ('CNC', 'Domain', 'Kỹ thuật - Xây dựng', ['lập trình cnc', 'vận hành máy cnc', 'cnc machining']),
    ('SCADA', 'Tool', 'Kỹ thuật - Xây dựng', []),
    ('Thiết kế điện', 'Domain', 'Kỹ thuật - Xây dựng', ['electrical design']),
    ('ISO 9001', 'Domain', 'Kỹ thuật - Xây dựng', ['hệ thống quản lý chất lượng', 'quality management system']),
    ('Lean Manufacturing', 'Domain', 'Kỹ thuật - Xây dựng', ['sản xuất tinh gọn', 'lean', '5s kaizen']),
    # --- Giáo dục - Đào tạo
    ('Luyện thi IELTS', 'Domain', 'Giáo dục - Đào tạo', ['đào tạo ielts', 'dạy ielts', 'giáo viên ielts', 'ielts teaching', 'ielts trainer']),
    ('Thiết kế bài giảng', 'Domain', 'Giáo dục - Đào tạo', ['instructional design', 'thiết kế khóa học']),
    ('Đào tạo doanh nghiệp', 'Domain', 'Giáo dục - Đào tạo', ['corporate training', 'trainer doanh nghiệp']),
    ('Công nghệ giáo dục', 'Domain', 'Giáo dục - Đào tạo', ['educational technology', 'edtech']),
    ('Tư vấn học đường', 'Domain', 'Giáo dục - Đào tạo', ['student counseling', 'tư vấn tâm lý học đường']),
    # --- Luật - Pháp lý
    ('Luật dân sự', 'Domain', 'Luật - Pháp lý', ['civil law']),
    ('Quản lý hợp đồng', 'Domain', 'Luật - Pháp lý', ['contract management', 'lưu trữ và theo dõi hợp đồng']),
    ('Soạn thảo văn bản pháp lý', 'Domain', 'Luật - Pháp lý', ['legal documentation', 'legal drafting']),
    # --- Nhân sự - Hành chính
    ('Talent Acquisition', 'Domain', 'Nhân sự - Hành chính', ['thu hút nhân tài', 'thu hút và tuyển chọn nhân tài']),
    ('Lương thưởng phúc lợi (C&B)', 'Domain', 'Nhân sự - Hành chính', ['c&b', 'lương thưởng phúc lợi']),
    ('Quản trị hành chính', 'Domain', 'Nhân sự - Hành chính', ['administrative management', 'quản lý hành chính']),
    # --- Du lịch - Nhà hàng - Khách sạn
    ('Quan hệ khách hàng khách sạn', 'Domain', 'Du lịch - Nhà hàng - Khách sạn', ['guest relations', 'guest relation officer', 'gro']),
    ('Tư vấn du lịch', 'Domain', 'Du lịch - Nhà hàng - Khách sạn', ['travel consulting', 'travel consultant', 'tư vấn tour']),
    ('Quản trị khách sạn', 'Domain', 'Du lịch - Nhà hàng - Khách sạn', ['hospitality management', 'hotel management', 'quản lý khách sạn']),
]

# More names for skills already in the dictionary.
EXTRA_ALIASES = [
    ('Logistics', ['logistics operations', 'vận hành logistics']),
    ('Quản lý chuỗi cung ứng', ['supply chain management', 'scm']),
    ('Import-Export', ['import and export', 'xnk']),
    ('Lão khoa', ['chuyên khoa lão', 'bác sĩ lão khoa']),
    ('Kế toán thuế', ['kế toán thuế doanh nghiệp']),
    ('Kế toán quản trị', ['management accounting']),
    ('Phân tích tài chính', ['financial analysis', 'financial analyst']),
    ('Phân tích đầu tư', ['investment analysis', 'investment analyst']),
    ('Recruitment', ['recruiter', 'chuyên viên tuyển dụng']),
    ('Human Resources', ['hành chính nhân sự', 'hr generalist']),
    ('Digital Marketing', ['marketing số', 'marketing kỹ thuật số']),
    ('SEO', ['search engine optimization', 'tối ưu hóa công cụ tìm kiếm']),
    ('Facebook Ads', ['quảng cáo facebook', 'meta ads']),
    ('Google Ads', ['quảng cáo google', 'google adwords']),
    ('Mobile Development', ['phát triển ứng dụng điện thoại', 'mobile application development']),
    ('Laptop Repair', ['sửa chữa laptop', 'sửa laptop']),
    ('Computer Hardware', ['phần cứng máy tính']),
    ('Thiết kế đồ họa', ['graphic design', 'graphic designer']),
    ('Nghiên cứu thị trường', ['market research']),
    ('Quan hệ công chúng', ['public relations']),
    ('Hồ sơ bệnh án điện tử', ['electronic medical records', 'emr', 'bệnh án điện tử']),
    ('Thương mại điện tử', ['e-commerce', 'ecommerce']),
    ('Phát triển kinh doanh', ['business development']),
]

# a, b, relation, weight. Pairs of MASTER PROMPT ADDENDUM §16 are marked with the test name they back.
RELATIONS = [
    # IT
    ('Arduino', 'Vi điều khiển', 'IMPLIES', 0.6), ('Vi điều khiển', 'Embedded Systems', 'IMPLIES', 0.7),
    ('Embedded Systems', 'IoT', 'SIMILAR', 0.5), ('Networking', 'Quản trị mạng', 'IMPLIES', 0.6),
    ('Cisco', 'Quản trị mạng', 'IMPLIES', 0.7), ('Motherboard Repair', 'Computer Hardware', 'IMPLIES', 0.7), # Y tế
    ('Tim mạch', 'Nội khoa', 'IMPLIES', 0.6), ('Chăm sóc người cao tuổi', 'Lão khoa', 'SIMILAR', 0.4),
    ('Chăm sóc người cao tuổi', 'Điều dưỡng', 'SIMILAR', 0.5),  # §16 điều dưỡng / chăm sóc sức khỏe
    ('Chăm sóc vết thương', 'Điều dưỡng', 'IMPLIES', 0.5), ('Theo dõi dấu hiệu sinh tồn', 'Điều dưỡng', 'IMPLIES', 0.5),
    ('Hồi sức cấp cứu', 'Sơ cấp cứu', 'IMPLIES', 0.8), ('Vật lý trị liệu', 'Phục hồi chức năng', 'IMPLIES', 0.75),
    ('Siêu âm', 'Chẩn đoán hình ảnh', 'IMPLIES', 0.7), ('Tư vấn sử dụng thuốc', 'Dược lâm sàng', 'SIMILAR', 0.5),
    ('Thực hành tốt nhà thuốc (GPP)', 'Quản lý dược phẩm', 'SIMILAR', 0.5), ('Ngoại khoa', 'Nội khoa', 'SIMILAR', 0.3),
    ('Điều dưỡng', 'Chăm sóc vết thương', 'PREREQUISITE', 0.3),
    # Kế toán - Tài chính
    ('Công nợ phải thu', 'Kế toán công nợ', 'IMPLIES', 0.75), ('Công nợ phải trả', 'Kế toán công nợ', 'IMPLIES', 0.75),
    ('Công nợ phải thu', 'Công nợ phải trả', 'SIMILAR', 0.5),  # AR ≠ AP when a job names one (§6)
    ('Kế toán tổng hợp', 'Accounting', 'IMPLIES', 0.85), ('Kế toán công nợ', 'Accounting', 'IMPLIES', 0.5),
    ('Kế toán thuế', 'Kế toán tổng hợp', 'SIMILAR', 0.5),  # §16 kế toán thuế / tổng hợp
    ('Kế toán tài chính', 'Báo cáo tài chính', 'IMPLIES', 0.7), ('Kế toán giá thành', 'Kế toán quản trị', 'IMPLIES', 0.6),
    ('Mô hình tài chính', 'Phân tích tài chính', 'IMPLIES', 0.6), ('Lập ngân sách', 'Hoạch định tài chính', 'SIMILAR', 0.5),
    ('Phần mềm kế toán MISA', 'Phần mềm kế toán', 'IMPLIES', 0.8),
    
    ('Excel', 'Mô hình tài chính', 'PREREQUISITE', 0.2),
    # Marketing - Kinh doanh
    ('SEO', 'SEM', 'SIMILAR', 0.5),  # §16 SEO / SEM
    ('Google Ads', 'SEM', 'IMPLIES', 0.75), ('SEM', 'Digital Marketing', 'IMPLIES', 0.7),
    ('Google Ads', 'Quảng cáo trực tuyến', 'IMPLIES', 0.75), ('Facebook Ads', 'Quảng cáo trực tuyến', 'IMPLIES', 0.75),
    ('Quảng cáo trực tuyến', 'Performance Marketing', 'SIMILAR', 0.6), ('Performance Marketing', 'Digital Marketing', 'IMPLIES', 0.7),
    ('Email Marketing', 'Digital Marketing', 'IMPLIES', 0.6), ('Google Analytics', 'Marketing Analytics', 'IMPLIES', 0.7),
    ('Marketing Analytics', 'Data Analysis', 'SIMILAR', 0.4), ('Quản lý bán lẻ', 'Sales', 'SIMILAR', 0.4),
    ('Digital Marketing', 'Performance Marketing', 'PREREQUISITE', 0.3),
    # Logistics
    ('Quản lý kho', 'Quản lý tồn kho', 'SIMILAR', 0.6),  # §16 quản lý kho / tồn kho
    ('Quản lý kho', 'Logistics', 'IMPLIES', 0.6), ('Quản lý tồn kho', 'Quản lý chuỗi cung ứng', 'IMPLIES', 0.5),
    ('Giao nhận vận tải', 'Logistics', 'IMPLIES', 0.7), ('Điều phối vận tải', 'Logistics', 'IMPLIES', 0.6),
    ('Khai báo hải quan', 'Import-Export', 'IMPLIES', 0.75), ('Mua hàng', 'Quản lý chuỗi cung ứng', 'IMPLIES', 0.5),
    ('Hoạch định nhu cầu', 'Quản lý chuỗi cung ứng', 'IMPLIES', 0.6), ('Phần mềm quản lý kho (WMS)', 'Quản lý kho', 'IMPLIES', 0.6),
    ('Giao nhận vận tải', 'Import-Export', 'SIMILAR', 0.5), ('Logistics', 'Quản lý chuỗi cung ứng', 'PREREQUISITE', 0.3),
    # Thiết kế
    ('Figma', 'Adobe XD', 'SIMILAR', 0.7),  # §16 Figma / Adobe XD
    ('UI Design', 'UI/UX Design', 'IMPLIES', 0.7), ('UX Design', 'UI/UX Design', 'IMPLIES', 0.7),
    ('UI Design', 'UX Design', 'SIMILAR', 0.5), ('UX Research', 'UX Design', 'IMPLIES', 0.6),
    ('Usability Testing', 'UX Research', 'IMPLIES', 0.6), ('Prototyping', 'UX Design', 'IMPLIES', 0.4),
    ('Typography', 'Thiết kế đồ họa', 'IMPLIES', 0.5), ('Motion Graphics', 'After Effects', 'SIMILAR', 0.6),
    ('Hoạt hình', 'Motion Graphics', 'SIMILAR', 0.5), ('SketchUp', 'Thiết kế nội thất', 'IMPLIES', 0.5),
    ('Thiết kế đồ họa', 'UI Design', 'PREREQUISITE', 0.25), ('Typography', 'UI Design', 'PREREQUISITE', 0.2),
    # Kỹ thuật - Xây dựng
    ('Revit', 'BIM', 'IMPLIES', 0.8), ('ETABS', 'Thiết kế kết cấu', 'IMPLIES', 0.7), ('SketchUp', 'Thiết kế kiến trúc', 'IMPLIES', 0.4),
    ('Revit', 'Thiết kế kiến trúc', 'IMPLIES', 0.5), ('CNC', 'Gia công cơ khí', 'IMPLIES', 0.7), ('SCADA', 'PLC', 'SIMILAR', 0.5),
    ('Thiết kế điện', 'Hệ thống điện công nghiệp', 'IMPLIES', 0.6), ('ISO 9001', 'Quality Control', 'SIMILAR', 0.5),
    ('Lean Manufacturing', 'Quản lý sản xuất', 'IMPLIES', 0.6),
     ('AutoCAD', 'BIM', 'PREREQUISITE', 0.2),
    # Giáo dục
    ('Luyện thi IELTS', 'Giảng dạy tiếng Anh', 'IMPLIES', 0.75),  # §16 giáo viên tiếng Anh / IELTS
    ('Thiết kế bài giảng', 'Phát triển chương trình học', 'SIMILAR', 0.6),
    ('Thiết kế bài giảng', 'E-learning', 'SIMILAR', 0.5), ('Công nghệ giáo dục', 'E-learning', 'IMPLIES', 0.6),
    ('Tư vấn học đường', 'Tâm lý giáo dục', 'IMPLIES', 0.6), ('Đào tạo doanh nghiệp', 'Đào tạo và phát triển nhân sự', 'SIMILAR', 0.6),
     ('Soạn giáo án', 'Thiết kế bài giảng', 'PREREQUISITE', 0.3),
    # Luật
    ('Soạn thảo hợp đồng', 'Quản lý hợp đồng', 'SIMILAR', 0.5), ('Soạn thảo hợp đồng', 'Soạn thảo văn bản pháp lý', 'IMPLIES', 0.6),
    ('Luật dân sự', 'Luật thương mại', 'PREREQUISITE', 0.3),
    # Nhân sự
    ('Recruitment', 'Talent Acquisition', 'IMPLIES', 0.7),  # §16 tuyển dụng / talent acquisition
    ('Thương hiệu tuyển dụng', 'Talent Acquisition', 'IMPLIES', 0.6), ('Tính lương', 'Lương thưởng phúc lợi (C&B)', 'IMPLIES', 0.7),
    ('Bảo hiểm xã hội', 'Lương thưởng phúc lợi (C&B)', 'IMPLIES', 0.5), ('Hành chính văn phòng', 'Quản trị hành chính', 'IMPLIES', 0.6),
    ('Human Resources', 'Talent Acquisition', 'PREREQUISITE', 0.2),
    # Du lịch - Khách sạn
    ('Lễ tân khách sạn', 'Quan hệ khách hàng khách sạn', 'SIMILAR', 0.6),  # §16 lễ tân / guest relations
    ('Điều hành tour', 'Tư vấn du lịch', 'SIMILAR', 0.5), ('Hướng dẫn viên du lịch', 'Tư vấn du lịch', 'SIMILAR', 0.4),
    ('Quản lý nhà hàng', 'Quản trị khách sạn', 'SIMILAR', 0.4), ('Quản lý buồng phòng', 'Quản trị khách sạn', 'IMPLIES', 0.5),
    ('Lễ tân khách sạn', 'Quản trị khách sạn', 'PREREQUISITE', 0.2),
]

# Tree: industry → [(DOMAIN, en, aliases, [(SPECIALIZATION, en, aliases, skills, [(JOB_ROLE, aliases, skills)])])].
# A skill may appear under many nodes, also of other industries (Excel, Figma, Quality Control, Tổ chức sự kiện).
T = list
TREE = {
    'Công nghệ thông tin': [
        ('Phát triển phần mềm', 'Software Development', ['lập trình', 'software engineering', 'lập trình viên'], [
            ('Frontend', 'Frontend Development', ['lập trình front-end', 'front end'],
             ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Vue.js', 'Angular', 'Next.js', 'Redux', 'jQuery',
              'Tailwind CSS', 'Bootstrap', 'Sass'],
             [('Frontend Developer', ['lập trình viên frontend', 'web frontend'], ['HTML', 'CSS', 'JavaScript', 'React'])]),
            ('Backend', 'Backend Development', ['lập trình back-end', 'back end', 'server side'],
             ['Node.js', 'Express.js', 'NestJS', 'Java', 'Spring Boot', 'Hibernate', 'C#', '.NET', 'ASP.NET', 'PHP', 'Laravel',
              'Python', 'Django', 'Flask', 'FastAPI', 'Go', 'Ruby', 'Rust', 'REST API', 'GraphQL', 'JSON'],
             [('Backend Developer', ['lập trình viên backend'], ['REST API', 'SQL'])]),
            ('Full-stack', 'Full-stack Development', ['fullstack', 'full stack'], ['JavaScript', 'React', 'Node.js', 'REST API', 'SQL'],
             [('Full-stack Developer', ['lập trình viên fullstack'], ['JavaScript', 'React', 'Node.js'])]),
            ('Lập trình di động', 'Mobile Development', ['phát triển ứng dụng điện thoại', 'mobile app', 'ứng dụng di động'],
             ['Mobile Development', 'Android', 'Android Studio', 'Kotlin', 'Jetpack Compose', 'iOS', 'Swift', 'SwiftUI', 'UIKit',
              'Xcode', 'Flutter', 'Dart', 'React Native', 'Mobile UI', 'Firebase'],
             [('Android Developer', ['lập trình viên android'], ['Android', 'Kotlin']),
              ('iOS Developer', ['lập trình viên ios'], ['iOS', 'Swift']),
              ('Flutter Developer', ['lập trình viên flutter'], ['Flutter', 'Dart'])]),
            ('Cơ sở dữ liệu', 'Databases', ['database', 'csdl'],
             ['SQL', 'MySQL', 'PostgreSQL', 'SQL Server', 'Oracle', 'SQLite', 'MongoDB', 'Redis', 'Database Administration'],
             [('Database Administrator', ['dba', 'quản trị cơ sở dữ liệu'], ['Database Administration', 'SQL'])]),
            ('Nền tảng lập trình', 'Programming Foundations', ['kiến thức nền tảng lập trình'],
             ['OOP', 'Data Structures and Algorithms', 'C', 'C++', 'Debugging', 'Git', 'GitHub', 'GitLab'], []),
            ('Phát triển game', 'Game Development', ['lập trình game'], ['Unity', 'C#'],
             [('Game Developer', ['lập trình viên game'], ['Unity'])]),
        ]),
        ('Dữ liệu và AI', 'Data & AI', ['data', 'trí tuệ nhân tạo', 'artificial intelligence'], [
            ('Phân tích dữ liệu', 'Data Analysis', ['data analytics'], ['Data Analysis', 'SQL', 'Excel', 'Power BI', 'Tableau', 'Pandas', 'NumPy'],
             [('Data Analyst', ['chuyên viên phân tích dữ liệu'], ['Data Analysis', 'SQL'])]),
            ('Kỹ thuật dữ liệu', 'Data Engineering', ['data engineer'], ['ETL', 'Airflow', 'Apache Spark', 'Elasticsearch', 'SQL', 'Python'],
             [('Data Engineer', ['kỹ sư dữ liệu'], ['ETL', 'SQL'])]),
            ('Học máy', 'AI & Machine Learning', ['machine learning', 'ai engineer', 'trí tuệ nhân tạo'],
             ['Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'NLP', 'Computer Vision', 'Python'],
             [('AI/ML Engineer', ['kỹ sư ai', 'kỹ sư học máy'], ['Machine Learning', 'Python'])]),
        ]),
        ('Hạ tầng và vận hành', 'Infrastructure & Operations', ['it infrastructure', 'hạ tầng công nghệ'], [
            ('DevOps', 'DevOps', ['devops engineer'], ['Docker', 'Kubernetes', 'CI/CD', 'Jenkins', 'Terraform', 'Nginx', 'Linux', 'Bash'],
             [('DevOps Engineer', ['kỹ sư devops'], ['Docker', 'CI/CD', 'Linux'])]),
            ('Điện toán đám mây', 'Cloud Computing', ['cloud'], ['AWS', 'Azure', 'Google Cloud', 'Docker', 'Terraform'],
             [('Cloud Engineer', ['kỹ sư cloud'], ['AWS'])]),
            ('Quản trị mạng', 'Network Administration', ['network', 'mạng máy tính'],
             ['Quản trị mạng', 'Networking', 'Cisco', 'Windows Server', 'Active Directory', 'Linux'],
             [('Network Administrator', ['nhân viên quản trị mạng'], ['Networking'])]),
            ('Hỗ trợ kỹ thuật', 'IT Support', ['it support', 'helpdesk', 'it helpdesk'],
             ['Technical Support', 'Windows', 'Hardware Troubleshooting', 'Networking'],
             [('IT Support', ['nhân viên it', 'kỹ thuật viên it'], ['Technical Support'])]),
        ]),
        ('An ninh mạng', 'Cybersecurity', ['bảo mật', 'security', 'an toàn thông tin'], [
            ('Bảo mật hệ thống', 'Security Operations', ['soc'], ['Network Security', 'SIEM', 'Penetration Testing', 'Linux'],
             [('Security Analyst', ['chuyên viên an ninh mạng'], ['Network Security']),
              ('Pentester', ['kiểm thử xâm nhập'], ['Penetration Testing'])]),
        ]),
        ('Kiểm thử phần mềm', 'Software Testing & QA', ['tester', 'qa', 'quality assurance', 'kiểm thử'], [
            ('Kiểm thử', 'Software Testing', ['software testing'],
             ['Manual Testing', 'Unit Testing', 'Jest', 'Selenium', 'Appium', 'Postman', 'Mobile Testing'],
             [('QA/Tester', ['nhân viên kiểm thử', 'qa engineer'], ['Manual Testing'])]),
        ]),
        ('Phần cứng và thiết bị', 'Hardware & Devices', ['phần cứng', 'thiết bị công nghệ'], [
            ('Sửa chữa thiết bị', 'Device Repair', ['sửa chữa máy tính', 'sửa chữa điện thoại', 'kỹ thuật viên sửa chữa'],
             ['Laptop Repair', 'Smartphone Repair', 'Motherboard Repair', 'Soldering', 'Hardware Troubleshooting', 'Computer Hardware'],
             [('Kỹ thuật viên sửa chữa laptop', ['laptop repair technician'], ['Laptop Repair']),
              ('Kỹ thuật viên sửa chữa điện thoại', ['mobile device repair'], ['Smartphone Repair'])]),
            ('Kỹ thuật phần cứng', 'Hardware Engineering', ['hardware engineer'],
             ['Computer Hardware', 'Electronics', 'Hardware Testing', 'Embedded Systems'], []),
            ('Hệ thống nhúng và IoT', 'Embedded & IoT', ['embedded', 'nhúng'], ['Embedded Systems', 'IoT', 'Vi điều khiển', 'Arduino', 'C', 'C++'],
             [('Embedded Engineer', ['kỹ sư nhúng'], ['Embedded Systems', 'C'])]),
        ]),
        ('Sản phẩm và kinh doanh công nghệ', 'Product & Tech Business', ['product'], [
            ('Phân tích nghiệp vụ', 'Business Analysis', ['ba', 'business analyst'], ['Business Analysis', 'Agile', 'Scrum', 'Jira'],
             [('Business Analyst', ['chuyên viên phân tích nghiệp vụ'], ['Business Analysis'])]),
            ('Quản lý sản phẩm', 'Product Management', ['product owner'], ['Product Management', 'Agile', 'Scrum', 'Jira', 'Figma'],
             [('Product Manager', ['quản lý sản phẩm'], ['Product Management'])]),
            ('Kinh doanh giải pháp công nghệ', 'Tech Sales', ['presales', 'kinh doanh công nghệ'],
             ['Presales', 'Customer Success', 'Sales', 'CRM'], []),
        ]),
    ],
    'Y tế - Dược': [
        ('Y học lâm sàng', 'Clinical Medicine', ['khám chữa bệnh', 'lâm sàng', 'bác sĩ'], [
            ('Nội khoa', 'Internal Medicine', ['internal medicine'], ['Nội khoa', 'Chẩn đoán lâm sàng', 'Khám chữa bệnh', 'Tim mạch'],
             [('Bác sĩ Nội khoa', ['internist'], ['Nội khoa', 'Khám chữa bệnh'])]),
            ('Lão khoa', 'Geriatrics', ['geriatrics', 'chuyên khoa lão'],
             ['Lão khoa', 'Chăm sóc người cao tuổi', 'Chăm sóc giảm nhẹ', 'Cơ xương khớp'],
             [('Bác sĩ Lão khoa', ['geriatrician'], ['Lão khoa', 'Khám chữa bệnh'])]),
            ('Nhi khoa', 'Pediatrics', ['pediatrics'], ['Nhi khoa', 'Tiêm chủng'],
             [('Bác sĩ Nhi khoa', ['pediatrician'], ['Nhi khoa'])]),
            ('Ngoại khoa', 'Surgery', ['surgery', 'phẫu thuật'], ['Ngoại khoa'],
             [('Bác sĩ Ngoại khoa', ['surgeon'], ['Ngoại khoa'])]),
            ('Cấp cứu', 'Emergency Care', ['emergency'], ['Hồi sức cấp cứu', 'Sơ cấp cứu'], []),
            ('Chăm sóc giảm nhẹ', 'Palliative Care', ['palliative care'], ['Chăm sóc giảm nhẹ'], []),
        ]),
        ('Điều dưỡng', 'Nursing', ['nursing', 'chăm sóc người bệnh', 'chăm sóc sức khỏe'], [
            ('Điều dưỡng lâm sàng', 'Clinical Nursing', ['clinical nursing'],
             ['Điều dưỡng', 'Kiểm soát nhiễm khuẩn', 'Chăm sóc vết thương', 'Theo dõi dấu hiệu sinh tồn', 'Tiêm chủng', 'Sơ cấp cứu'],
             [('Điều dưỡng viên', ['nurse', 'y tá'], ['Điều dưỡng'])]),
            ('Chăm sóc người cao tuổi', 'Elderly Care', ['geriatric care', 'chăm sóc bệnh nhân cao tuổi'],
             ['Chăm sóc người cao tuổi', 'Điều dưỡng', 'Theo dõi dấu hiệu sinh tồn'],
             [('Điều dưỡng chăm sóc người cao tuổi', ['caregiver'], ['Chăm sóc người cao tuổi'])]),
        ]),
        ('Dược', 'Pharmacy', ['dược phẩm', 'pharmacy'], [
            ('Dược lâm sàng', 'Clinical Pharmacy', ['clinical pharmacy'], ['Dược lâm sàng', 'Tư vấn sử dụng thuốc'],
             [('Dược sĩ lâm sàng', ['clinical pharmacist'], ['Dược lâm sàng'])]),
            ('Nhà thuốc và phân phối', 'Retail Pharmacy', ['nhà thuốc'], ['Quản lý dược phẩm', 'Thực hành tốt nhà thuốc (GPP)', 'Tư vấn sử dụng thuốc'],
             [('Dược sĩ tư vấn', ['pharmacist'], ['Tư vấn sử dụng thuốc'])]),
            ('Sản xuất dược phẩm', 'Pharmaceutical Manufacturing', ['bào chế'], ['Bào chế dược phẩm'], []),
        ]),
        ('Cận lâm sàng', 'Diagnostics', ['cận lâm sàng', 'chẩn đoán'], [
            ('Xét nghiệm y học', 'Medical Laboratory', ['medical laboratory', 'xét nghiệm'], ['Xét nghiệm y học', 'Kiểm soát nhiễm khuẩn'],
             [('Kỹ thuật viên xét nghiệm', ['lab technician'], ['Xét nghiệm y học'])]),
            ('Chẩn đoán hình ảnh', 'Medical Imaging', ['radiology', 'imaging'], ['Chẩn đoán hình ảnh', 'Siêu âm'],
             [('Kỹ thuật viên chẩn đoán hình ảnh', ['radiographer'], ['Chẩn đoán hình ảnh'])]),
        ]),
        ('Phục hồi chức năng', 'Rehabilitation', ['rehabilitation', 'chăm sóc sức khỏe'], [
            ('Vật lý trị liệu', 'Physiotherapy', ['physiotherapy'], ['Vật lý trị liệu', 'Phục hồi chức năng', 'Cơ xương khớp'],
             [('Kỹ thuật viên vật lý trị liệu', ['physiotherapist'], ['Vật lý trị liệu'])]),
        ]),
        ('Y tế công cộng và quản lý', 'Public Health & Management', ['y tế cộng đồng', 'public health', 'chăm sóc sức khỏe'], [
            ('Y tế công cộng', 'Public Health', ['chăm sóc sức khỏe cộng đồng'], ['Y tế công cộng', 'Giáo dục sức khỏe', 'Tiêm chủng'], []),
            ('Quản lý bệnh viện', 'Hospital Management', ['hospital management'], ['Quản lý bệnh viện', 'Hồ sơ bệnh án điện tử'], []),
        ]),
    ],
    'Kế toán - Tài chính': [
        ('Kế toán', 'Accounting', ['accounting', 'kế toán viên'], [
            ('Kế toán tổng hợp', 'General Accounting', ['general accounting'],
             ['Kế toán tổng hợp', 'Accounting', 'Báo cáo tài chính', 'Chuẩn mực kế toán Việt Nam', 'Phần mềm kế toán MISA', 'Phần mềm kế toán', 'Excel'],
             [('Kế toán tổng hợp', ['general accountant'], ['Kế toán tổng hợp'])]),
            ('Kế toán thuế', 'Tax Accounting', ['tax'], ['Kế toán thuế', 'Accounting'],
             [('Kế toán thuế', ['tax accountant'], ['Kế toán thuế'])]),
            ('Kế toán công nợ', 'Accounts Receivable & Payable', ['công nợ'], ['Kế toán công nợ', 'Công nợ phải thu', 'Công nợ phải trả', 'Excel'],
             [('Kế toán công nợ', ['ar/ap accountant'], ['Kế toán công nợ'])]),
            ('Kế toán quản trị', 'Management Accounting', ['management accounting'], ['Kế toán quản trị', 'Kế toán giá thành', 'Lập ngân sách'], []),
            ('Kế toán tài chính', 'Financial Accounting', ['financial accounting'], ['Kế toán tài chính', 'Báo cáo tài chính', 'IFRS', 'Chuẩn mực kế toán Việt Nam'], []),
        ]),
        ('Kiểm toán', 'Audit', ['audit', 'kiểm toán viên'], [
            ('Kiểm toán độc lập', 'External Audit', ['external audit'], ['Auditing', 'Báo cáo tài chính', 'IFRS'],
             [('Trợ lý kiểm toán', ['audit assistant'], ['Auditing'])]),
            ('Kiểm soát nội bộ', 'Internal Control', ['internal audit'], ['Kiểm soát nội bộ', 'Auditing', 'Quản lý rủi ro'], []),
        ]),
        ('Tài chính', 'Finance', ['finance', 'tài chính doanh nghiệp'], [
            ('Phân tích tài chính', 'Financial Analysis', ['financial analysis'], ['Phân tích tài chính', 'Mô hình tài chính', 'Excel', 'Power BI'],
             [('Chuyên viên phân tích tài chính', ['financial analyst'], ['Phân tích tài chính'])]),
            ('Hoạch định tài chính', 'Financial Planning & Budgeting', ['fp&a'], ['Hoạch định tài chính', 'Lập ngân sách'], []),
            ('Đầu tư', 'Investment', ['investment'], ['Phân tích đầu tư', 'Phân tích tài chính'],
             [('Chuyên viên phân tích đầu tư', ['investment analyst'], ['Phân tích đầu tư'])]),
            ('Quản trị rủi ro', 'Risk Management', ['risk'], ['Quản lý rủi ro'], []),
        ]),
        ('Ngân hàng và bảo hiểm', 'Banking & Insurance', ['ngân hàng', 'banking'], [
            ('Ngân hàng', 'Banking', ['banking'], ['Nghiệp vụ ngân hàng', 'Customer Service'],
             [('Giao dịch viên', ['bank teller'], ['Nghiệp vụ ngân hàng'])]),
            ('Tín dụng', 'Credit', ['credit'], ['Thẩm định tín dụng', 'Phân tích tài chính', 'Quản lý rủi ro'],
             [('Chuyên viên thẩm định tín dụng', ['credit analyst'], ['Thẩm định tín dụng'])]),
            ('Bảo hiểm', 'Insurance', ['insurance'], ['Tư vấn bảo hiểm'], []),
        ]),
    ],
    'Kinh doanh - Marketing': [
        ('Marketing', 'Marketing', ['marketing'], [
            ('Digital Marketing', 'Digital Marketing', ['marketing số', 'marketing online'],
             ['Digital Marketing', 'SEO', 'SEM', 'Google Ads', 'Facebook Ads', 'Quảng cáo trực tuyến', 'Performance Marketing',
              'Email Marketing', 'Google Analytics', 'Marketing Analytics'],
             [('SEO Specialist', ['chuyên viên seo'], ['SEO']), ('SEM Specialist', ['chuyên viên sem'], ['SEM', 'Google Ads']),
              ('Performance Marketer', ['chuyên viên quảng cáo'], ['Quảng cáo trực tuyến', 'Performance Marketing'])]),
            ('Content Marketing', 'Content Marketing', ['nội dung', 'content'], ['Content Marketing', 'Copywriting', 'SEO'],
             [('Content Marketer', ['chuyên viên content'], ['Content Marketing', 'Copywriting'])]),
            ('Social Media Marketing', 'Social Media Marketing', ['mạng xã hội'], ['Social Media Marketing', 'Facebook Ads', 'Content Marketing', 'Canva'],
             [('Social Media Specialist', ['chuyên viên social media'], ['Social Media Marketing'])]),
            ('Thương hiệu và truyền thông', 'Brand & Communications', ['branding', 'pr'],
             ['Quản lý thương hiệu', 'Quan hệ công chúng', 'Tổ chức sự kiện', 'Nhận diện thương hiệu'], []),
            ('Nghiên cứu thị trường', 'Market Research', ['market research'], ['Nghiên cứu thị trường', 'Data Analysis', 'Marketing Analytics'], []),
        ]),
        ('Kinh doanh', 'Sales & Business Development', ['bán hàng', 'sales', 'kinh doanh'], [
            ('Bán hàng', 'Sales', ['sales'], ['Sales', 'Bán hàng B2B', 'Telesales', 'Đàm phán', 'CRM', 'Customer Service'],
             [('Nhân viên kinh doanh', ['sales executive'], ['Sales'])]),
            ('Phát triển kinh doanh', 'Business Development', ['business development'], ['Phát triển kinh doanh', 'Bán hàng B2B', 'Đàm phán'], []),
            ('Chăm sóc khách hàng', 'Customer Service & CRM', ['customer service', 'cskh'],
             ['Customer Service', 'Chăm sóc khách hàng doanh nghiệp', 'CRM', 'Customer Success', 'Communication'],
             [('Nhân viên chăm sóc khách hàng', ['customer service representative'], ['Customer Service'])]),
            ('Thương mại điện tử', 'E-commerce', ['e-commerce'], ['Thương mại điện tử', 'Digital Marketing', 'Google Ads'], []),
            ('Bán lẻ', 'Retail Management', ['retail'], ['Quản lý bán lẻ', 'Sales', 'Customer Service'], []),
        ]),
    ],
    LOGISTICS: [
        ('Chuỗi cung ứng', 'Supply Chain', ['supply chain', 'scm'], [
            ('Quản lý chuỗi cung ứng', 'Supply Chain Management', ['supply chain management'],
             ['Quản lý chuỗi cung ứng', 'Hoạch định nhu cầu', 'Mua hàng', 'Quản lý tồn kho', 'Excel'],
             [('Chuyên viên chuỗi cung ứng', ['supply chain specialist'], ['Quản lý chuỗi cung ứng'])]),
            ('Mua hàng', 'Procurement', ['procurement', 'thu mua'], ['Mua hàng', 'Đàm phán'],
             [('Nhân viên mua hàng', ['purchaser', 'buyer'], ['Mua hàng'])]),
        ]),
        ('Kho vận', 'Warehousing & Transport', ['logistics', 'kho vận'], [
            ('Kho hàng', 'Warehousing', ['warehouse', 'kho bãi'], ['Quản lý kho', 'Quản lý tồn kho', 'Phần mềm quản lý kho (WMS)', 'Excel'],
             [('Nhân viên quản lý kho', ['thủ kho', 'warehouse staff'], ['Quản lý kho'])]),
            ('Vận tải', 'Transportation', ['transportation', 'vận tải'], ['Điều phối vận tải', 'Logistics'],
             [('Nhân viên điều phối vận tải', ['dispatcher'], ['Điều phối vận tải'])]),
        ]),
        ('Xuất nhập khẩu', 'Import & Export', ['import export', 'xnk'], [
            ('Chứng từ và hải quan', 'Customs & Documentation', ['hải quan'], ['Import-Export', 'Khai báo hải quan', 'English'],
             [('Nhân viên xuất nhập khẩu', ['import export staff'], ['Import-Export'])]),
            ('Giao nhận', 'Freight Forwarding', ['forwarding'], ['Giao nhận vận tải', 'Import-Export', 'Logistics'],
             [('Nhân viên giao nhận', ['freight forwarder'], ['Giao nhận vận tải'])]),
        ]),
    ],
    'Thiết kế - Sáng tạo': [
        ('Thiết kế đồ họa', 'Graphic Design', ['graphic design', 'đồ họa'], [
            ('Thiết kế ấn phẩm và thương hiệu', 'Graphic & Branding Design', ['branding design'],
             ['Thiết kế đồ họa', 'Photoshop', 'Illustrator', 'InDesign', 'Canva', 'Typography', 'Nhận diện thương hiệu'],
             [('Graphic Designer', ['nhân viên thiết kế đồ họa'], ['Thiết kế đồ họa', 'Photoshop', 'Illustrator'])]),
            ('Minh họa', 'Illustration', ['illustration'], ['Vẽ minh họa', 'Illustrator', 'Photoshop'], []),
        ]),
        ('Thiết kế sản phẩm số', 'Digital Product Design', ['ui/ux', 'product design'], [
            ('UI/UX', 'UI/UX Design', ['thiết kế ui/ux'],
             ['UI/UX Design', 'UI Design', 'UX Design', 'UX Research', 'Prototyping', 'Usability Testing', 'Figma', 'Adobe XD'],
             [('UI/UX Designer', ['nhà thiết kế ui/ux'], ['UI/UX Design', 'Figma'])]),
        ]),
        ('Video và chuyển động', 'Video & Motion', ['video', 'multimedia'], [
            ('Dựng phim', 'Video Editing', ['video editor'], ['Dựng video', 'Premiere Pro', 'After Effects'],
             [('Video Editor', ['nhân viên dựng phim'], ['Dựng video'])]),
            ('Motion Graphics và hoạt hình', 'Motion & Animation', ['animation'], ['Motion Graphics', 'Hoạt hình', 'After Effects'], []),
            ('Nhiếp ảnh', 'Photography', ['photography'], ['Nhiếp ảnh', 'Photoshop'], []),
        ]),
        ('Thiết kế không gian', 'Spatial Design', ['3d'], [
            ('Thiết kế nội thất', 'Interior Design', ['interior design'], ['Thiết kế nội thất', 'SketchUp', 'Thiết kế 3D', 'AutoCAD'],
             [('Interior Designer', ['nhân viên thiết kế nội thất'], ['Thiết kế nội thất'])]),
            ('Dựng hình 3D', '3D Modeling', ['3d modeling'], ['Thiết kế 3D', 'SketchUp'], []),
        ]),
    ],
    'Kỹ thuật - Xây dựng': [
        ('Xây dựng', 'Construction & Civil Engineering', ['civil engineering', 'xây dựng dân dụng'], [
            ('Kết cấu', 'Structural Engineering', ['structural'], ['Thiết kế kết cấu', 'ETABS', 'AutoCAD', 'Đọc bản vẽ kỹ thuật'],
             [('Kỹ sư kết cấu', ['structural engineer'], ['Thiết kế kết cấu'])]),
            ('Thi công và quản lý dự án', 'Construction Management', ['construction management'],
             ['Giám sát thi công', 'Quản lý dự án xây dựng', 'Dự toán công trình', 'An toàn lao động', 'Đọc bản vẽ kỹ thuật'],
             [('Kỹ sư giám sát thi công', ['site engineer'], ['Giám sát thi công']),
              ('Kỹ sư dự toán', ['quantity surveyor'], ['Dự toán công trình'])]),
            ('Thiết kế kỹ thuật và BIM', 'CAD & BIM', ['thiết kế kỹ thuật', 'cad', 'bim'], ['AutoCAD', 'Revit', 'BIM', 'Đọc bản vẽ kỹ thuật'],
             [('CAD Designer', ['họa viên cad'], ['AutoCAD']), ('BIM Modeler', ['dựng hình bim'], ['Revit', 'BIM'])]),
            ('Kiến trúc', 'Architecture', ['architecture'], ['Thiết kế kiến trúc', 'AutoCAD', 'Revit', 'SketchUp'],
             [('Kiến trúc sư', ['architect'], ['Thiết kế kiến trúc'])]),
        ]),
        ('Cơ khí', 'Mechanical Engineering', ['mechanical'], [
            ('Thiết kế và gia công cơ khí', 'Mechanical Design & Machining', ['machining'], ['Gia công cơ khí', 'CNC', 'SolidWorks', 'Đọc bản vẽ kỹ thuật'],
             [('Kỹ sư cơ khí', ['mechanical engineer'], ['Gia công cơ khí'])]),
            ('Bảo trì công nghiệp', 'Industrial Maintenance', ['maintenance'], ['Bảo trì máy móc', 'An toàn lao động'],
             [('Kỹ thuật viên bảo trì', ['maintenance technician'], ['Bảo trì máy móc'])]),
        ]),
        ('Điện - Tự động hóa', 'Electrical & Automation', ['điện', 'tự động hóa', 'automation'], [
            ('Điện công nghiệp', 'Electrical Engineering', ['electrical'], ['Hệ thống điện công nghiệp', 'Thiết kế điện', 'An toàn lao động'],
             [('Kỹ sư điện', ['electrical engineer'], ['Hệ thống điện công nghiệp'])]),
            ('Tự động hóa', 'Automation', ['automation'], ['PLC', 'SCADA', 'Hệ thống điện công nghiệp'],
             [('Kỹ sư tự động hóa', ['automation engineer'], ['PLC'])]),
            ('Điện tử', 'Electronics Engineering', ['electronics'], ['Electronics', 'Embedded Systems', 'Soldering'], []),
        ]),
        ('Sản xuất và chất lượng', 'Manufacturing & Quality', ['sản xuất', 'manufacturing'], [
            ('Quản lý sản xuất', 'Production Management', ['production'], ['Quản lý sản xuất', 'Lean Manufacturing'], []),
            ('Quản lý chất lượng', 'Quality Control', ['qc', 'qa'], ['Quality Control', 'ISO 9001'],
             [('Nhân viên QC', ['quality control staff'], ['Quality Control'])]),
            ('An toàn lao động', 'Occupational Safety', ['hse', 'occupational safety'], ['An toàn lao động'], []),
        ]),
    ],
    'Giáo dục - Đào tạo': [
        ('Giảng dạy', 'Teaching', ['teaching', 'giáo viên'], [
            ('Giảng dạy phổ thông', 'School Teaching', ['dạy học'],
             ['Giảng dạy', 'Soạn giáo án', 'Quản lý lớp học', 'Chủ nhiệm lớp', 'Kiểm tra đánh giá học sinh', 'Tâm lý giáo dục'],
             [('Giáo viên', ['teacher'], ['Giảng dạy', 'Soạn giáo án'])]),
            ('Giảng dạy ngoại ngữ', 'Language Education', ['english education', 'dạy ngoại ngữ'],
             ['Giảng dạy tiếng Anh', 'Luyện thi IELTS', 'English'],
             [('Giáo viên tiếng Anh', ['english teacher'], ['Giảng dạy tiếng Anh']),
              ('Giáo viên IELTS', ['ielts teacher'], ['Luyện thi IELTS'])]),
            ('Giáo dục mầm non', 'Early Childhood Education', ['mầm non'], ['Giáo dục mầm non', 'Tâm lý giáo dục'],
             [('Giáo viên mầm non', ['preschool teacher'], ['Giáo dục mầm non'])]),
        ]),
        ('Phát triển chương trình', 'Curriculum & Learning Design', ['curriculum'], [
            ('Thiết kế chương trình và bài giảng', 'Curriculum & Instructional Design', ['instructional design'],
             ['Phát triển chương trình học', 'Thiết kế bài giảng', 'Kiểm tra đánh giá học sinh'], []),
            ('Đào tạo trực tuyến', 'Online Education', ['e-learning', 'edtech'], ['E-learning', 'Công nghệ giáo dục', 'Thiết kế bài giảng'], []),
        ]),
        ('Quản lý và tư vấn giáo dục', 'Education Management & Counseling', ['academic management'], [
            ('Tư vấn giáo dục', 'Student Counseling', ['tư vấn tuyển sinh'], ['Tư vấn tuyển sinh', 'Tư vấn học đường', 'Communication'],
             [('Tư vấn viên tuyển sinh', ['admission consultant'], ['Tư vấn tuyển sinh'])]),
            ('Đào tạo doanh nghiệp', 'Corporate Training', ['corporate training'], ['Đào tạo doanh nghiệp', 'Presentation', 'Thiết kế bài giảng'], []),
        ]),
    ],
    'Luật - Pháp lý': [
        ('Luật kinh doanh', 'Business Law', ['corporate law', 'pháp lý doanh nghiệp'], [
            ('Luật doanh nghiệp', 'Corporate Law', ['corporate law'], ['Luật doanh nghiệp', 'Soạn thảo hợp đồng', 'Tuân thủ pháp lý'],
             [('Chuyên viên pháp lý doanh nghiệp', ['legal executive', 'in-house counsel'], ['Luật doanh nghiệp'])]),
            ('Luật thương mại và hợp đồng', 'Commercial & Contract Law', ['commercial law', 'contract law'],
             ['Luật thương mại', 'Soạn thảo hợp đồng', 'Quản lý hợp đồng', 'Đàm phán'],
             [('Chuyên viên soạn thảo hợp đồng', ['contract specialist'], ['Soạn thảo hợp đồng'])]),
            ('Sở hữu trí tuệ', 'Intellectual Property', ['ip'], ['Sở hữu trí tuệ'],
             [('Chuyên viên sở hữu trí tuệ', ['ip specialist'], ['Sở hữu trí tuệ'])]),
            ('Tuân thủ', 'Compliance', ['compliance'], ['Tuân thủ pháp lý', 'Kiểm soát nội bộ'], []),
        ]),
        ('Luật dân sự và lao động', 'Civil & Labor Law', ['civil law', 'labor law'], [
            ('Luật lao động', 'Labor Law', ['labor law'], ['Luật lao động', 'Quan hệ lao động'],
             [('Chuyên viên tư vấn luật lao động', ['labor law consultant'], ['Luật lao động'])]),
            ('Luật dân sự và đất đai', 'Civil & Land Law', ['đất đai'], ['Luật dân sự', 'Luật đất đai', 'Nghiệp vụ công chứng'], []),
        ]),
        ('Hành nghề luật', 'Legal Practice', ['luật sư', 'tư vấn pháp lý'], [
            ('Tranh tụng', 'Litigation', ['litigation'], ['Tố tụng', 'Nghiên cứu pháp luật'],
             [('Luật sư tranh tụng', ['litigator'], ['Tố tụng'])]),
            ('Tư vấn và nghiên cứu pháp lý', 'Legal Consulting & Research', ['legal research'],
             ['Tư vấn pháp lý', 'Nghiên cứu pháp luật', 'Soạn thảo văn bản pháp lý'], []),
        ]),
    ],
    'Nhân sự - Hành chính': [
        ('Nhân sự', 'Human Resources', ['hr', 'human resources'], [
            ('Tuyển dụng và thu hút nhân tài', 'Recruitment & Talent Acquisition', ['tuyển dụng nhân sự'],
             ['Recruitment', 'Talent Acquisition', 'Thương hiệu tuyển dụng'],
             [('Chuyên viên tuyển dụng', ['recruiter'], ['Recruitment'])]),
            ('Lương thưởng phúc lợi', 'Compensation & Benefits', ['c&b', 'payroll'], ['Lương thưởng phúc lợi (C&B)', 'Tính lương', 'Bảo hiểm xã hội', 'Excel'],
             [('Chuyên viên C&B', ['c&b specialist'], ['Tính lương'])]),
            ('Quan hệ lao động', 'Employee Relations', ['employee relations'], ['Quan hệ lao động', 'Luật lao động'], []),
            ('Đào tạo và phát triển', 'Learning & Development', ['l&d'], ['Đào tạo và phát triển nhân sự', 'Đào tạo doanh nghiệp', 'Quản lý hiệu suất'], []),
            ('Vận hành nhân sự', 'HR Operations', ['hr operations'], ['Human Resources', 'HRIS', 'Quản lý hiệu suất'],
             [('Chuyên viên nhân sự tổng hợp', ['hr generalist'], ['Human Resources'])]),
        ]),
        ('Hành chính', 'Administration', ['administration'], [
            ('Hành chính văn phòng', 'Office Administration', ['office administration'],
             ['Hành chính văn phòng', 'Văn thư lưu trữ', 'Tin học văn phòng', 'Quản trị hành chính'],
             [('Nhân viên hành chính', ['admin staff'], ['Hành chính văn phòng'])]),
        ]),
    ],
    'Du lịch - Nhà hàng - Khách sạn': [
        ('Khách sạn', 'Hotel Operations', ['hotel', 'hospitality'], [
            ('Tiền sảnh', 'Front Office & Guest Relations', ['front office'],
             ['Lễ tân khách sạn', 'Quan hệ khách hàng khách sạn', 'Đặt phòng khách sạn', 'Phần mềm quản lý khách sạn', 'English'],
             [('Lễ tân khách sạn', ['receptionist'], ['Lễ tân khách sạn']),
              ('Nhân viên quan hệ khách hàng', ['guest relations officer'], ['Quan hệ khách hàng khách sạn'])]),
            ('Buồng phòng', 'Housekeeping', ['housekeeping'], ['Quản lý buồng phòng'], []),
            ('Quản trị khách sạn', 'Hospitality Management', ['hospitality management'], ['Quản trị khách sạn', 'Quản lý buồng phòng', 'Quản lý nhà hàng'], []),
        ]),
        ('Nhà hàng - Ẩm thực', 'Food & Beverage', ['f&b', 'nhà hàng'], [
            ('Phục vụ và quản lý nhà hàng', 'Restaurant Operations', ['restaurant'], ['Phục vụ nhà hàng', 'Quản lý nhà hàng', 'Pha chế'],
             [('Nhân viên phục vụ', ['waiter', 'waitress'], ['Phục vụ nhà hàng'])]),
            ('Bếp', 'Culinary', ['kitchen', 'đầu bếp'], ['Nấu ăn chuyên nghiệp', 'Vệ sinh an toàn thực phẩm'],
             [('Đầu bếp', ['chef', 'cook'], ['Nấu ăn chuyên nghiệp'])]),
        ]),
        ('Lữ hành và sự kiện', 'Travel & Events', ['travel', 'tour'], [
            ('Lữ hành', 'Tour Operations', ['tour operations'], ['Điều hành tour', 'Hướng dẫn viên du lịch', 'Tư vấn du lịch'],
             [('Hướng dẫn viên du lịch', ['tour guide'], ['Hướng dẫn viên du lịch']),
              ('Nhân viên điều hành tour', ['tour operator'], ['Điều hành tour'])]),
            ('Sự kiện', 'Event Management', ['event'], ['Tổ chức sự kiện'], []),
        ]),
    ],
}
