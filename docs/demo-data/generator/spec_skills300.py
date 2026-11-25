# Skills added for the 300-job set (on top of 0002/0009/0023), their aliases and ontology relations (same model as
# 0016/0023: IMPLIES = knowing A implies part of B, SIMILAR = partial substitute both ways, PREREQUISITE = foundation).
# Deliberately absent: any relation between repair skills (Smartphone Repair) and app development (Android, iOS),
# and no Kotlin ~ Swift equivalence beyond the existing weak SIMILAR 0.4 of 0016.
NEW_SKILLS = [
    ('Unity', 'Framework', 'game-development', ['unity3d', 'unity engine']),
    ('Business Analysis', 'Domain', 'process', ['phân tích nghiệp vụ', 'business analyst']),
    ('Embedded Systems', 'Domain', 'embedded', ['hệ thống nhúng', 'lập trình nhúng', 'embedded c']),
    ('Motherboard Repair', 'Domain', 'hardware-support', ['sửa mainboard', 'sửa bo mạch', 'motherboard diagnostics']),
    ('Quality Control', 'Domain', 'hardware-support', ['kiểm soát chất lượng', 'qc sản phẩm']),
    ('Hardware Testing', 'Domain', 'hardware-support', ['kiểm thử phần cứng', 'hardware validation']),
    ('NLP', 'Domain', 'ai', ['natural language processing', 'xử lý ngôn ngữ tự nhiên']),
    ('Computer Vision', 'Domain', 'ai', ['thị giác máy tính', 'xử lý ảnh']),
    ('ETL', 'Domain', 'data', ['data pipeline']),
    ('Apache Spark', 'Tool', 'data', ['spark', 'pyspark']),
    ('Airflow', 'Tool', 'data', ['apache airflow']),
    ('Network Security', 'Domain', 'cybersecurity', ['an ninh mạng', 'bảo mật mạng', 'cybersecurity']),
    ('Penetration Testing', 'Domain', 'cybersecurity', ['pentest', 'kiểm thử xâm nhập']),
    ('SIEM', 'Tool', 'cybersecurity', ['splunk', 'wazuh']),
    ('Windows Server', 'Tool', 'it-support', []),
    ('Active Directory', 'Tool', 'it-support', []),
    ('Cisco', 'Tool', 'it-support', ['ccna', 'ccnp']),
    ('Terraform', 'Tool', 'devops', ['infrastructure as code']),
    ('Database Administration', 'Domain', 'data', ['quản trị cơ sở dữ liệu', 'dba']),
    ('Product Management', 'Domain', 'product', ['quản lý sản phẩm']),
    ('CRM', 'Tool', 'tech-sales', ['salesforce', 'hubspot']),
    ('Customer Success', 'Domain', 'customer-facing', []),
]

# Extra aliases for skills that already exist (0002/0009/0023), from the prompt's normalisation list.
EXTRA_ALIASES = [
    ('Android', 'android sdk'), ('Android', 'android app development'),
    ('Mobile Development', 'lập trình ứng dụng di động'), ('Debugging', 'mobile app debugging'),
    ('OOP', 'object-oriented programming'),
]

RELATIONS = [
    ('Unity', 'C#', 'PREREQUISITE', 0.4), ('Unity', 'Mobile Development', 'SIMILAR', 0.3),
    ('Business Analysis', 'Communication', 'IMPLIES', 0.5),
    ('Embedded Systems', 'C', 'PREREQUISITE', 0.4), ('Embedded Systems', 'Electronics', 'SIMILAR', 0.4),
    ('Motherboard Repair', 'Hardware Troubleshooting', 'IMPLIES', 0.8), ('Motherboard Repair', 'Soldering', 'IMPLIES', 0.7),
    ('Motherboard Repair', 'Laptop Repair', 'SIMILAR', 0.5), ('Electronics', 'Motherboard Repair', 'PREREQUISITE', 0.3),
    ('Hardware Testing', 'Quality Control', 'SIMILAR', 0.4), ('Hardware Testing', 'Electronics', 'PREREQUISITE', 0.3),
    ('NLP', 'Machine Learning', 'IMPLIES', 0.8), ('NLP', 'Deep Learning', 'IMPLIES', 0.6),
    ('Computer Vision', 'Machine Learning', 'IMPLIES', 0.8), ('Computer Vision', 'Deep Learning', 'IMPLIES', 0.6),
    ('ETL', 'SQL', 'IMPLIES', 0.5), ('Apache Spark', 'ETL', 'IMPLIES', 0.6), ('Airflow', 'ETL', 'IMPLIES', 0.6),
    ('Penetration Testing', 'Network Security', 'IMPLIES', 0.8), ('SIEM', 'Network Security', 'IMPLIES', 0.6),
    ('Networking', 'Network Security', 'PREREQUISITE', 0.3), ('Linux', 'Network Security', 'PREREQUISITE', 0.2),
    ('Windows Server', 'Windows', 'IMPLIES', 0.6), ('Active Directory', 'Windows Server', 'IMPLIES', 0.6),
    ('Cisco', 'Networking', 'IMPLIES', 0.85), ('Terraform', 'CI/CD', 'SIMILAR', 0.3), ('Terraform', 'AWS', 'SIMILAR', 0.3),
    ('Database Administration', 'SQL', 'IMPLIES', 0.8), ('Database Administration', 'MySQL', 'SIMILAR', 0.4),
    ('Product Management', 'Business Analysis', 'SIMILAR', 0.4), ('CRM', 'Sales', 'SIMILAR', 0.3),
    ('Customer Success', 'Customer Service', 'IMPLIES', 0.6), ('Customer Success', 'Communication', 'IMPLIES', 0.5),
]

# Multi-level taxonomy (documentation + "domain" grouping). Parent/child is NOT inheritance of skills: a candidate
# is never assumed to know a child because they know the parent (OKF only follows explicit relations).
TAXONOMY = {
    'Information Technology': {
        'Software Development': {
            'Web Development': {'Frontend': ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue.js', 'Angular'],
                                'Backend': ['Node.js', 'NestJS', 'Java', 'Spring Boot', 'Python', 'FastAPI', 'Django', 'PHP',
                                            'Laravel', 'C#', 'ASP.NET', 'Go', 'REST API'],
                                'Full-stack': ['JavaScript', 'SQL', 'REST API']},
            'Mobile Development': {'Android Development': ['Android', 'Kotlin', 'Java', 'Jetpack Compose', 'Android Studio'],
                                   'iOS Development': ['iOS', 'Swift', 'Xcode', 'UIKit', 'SwiftUI'],
                                   'Cross-platform Development': ['Flutter', 'Dart', 'React Native'],
                                   'Mobile Firmware': ['Embedded Systems', 'C', 'Linux']},
            'Game Development': ['Unity', 'C#', 'C++'],
            'Software Engineering Practice': ['OOP', 'Data Structures and Algorithms', 'Git', 'Unit Testing', 'Debugging'],
        },
        'Software Testing': {'Web Testing': ['Manual Testing', 'Selenium', 'Postman', 'Jira'],
                             'Mobile App Testing': ['Mobile Testing', 'Appium']},
        'AI, Data & Security': {'AI / ML': ['Machine Learning', 'Deep Learning', 'NLP', 'Computer Vision', 'PyTorch',
                                            'TensorFlow', 'Scikit-learn'],
                                'Data': ['SQL', 'Data Analysis', 'ETL', 'Apache Spark', 'Airflow', 'Power BI', 'Excel', 'Pandas'],
                                'Cybersecurity': ['Network Security', 'Penetration Testing', 'SIEM']},
        'IT Support & Infrastructure': {'Computer Support': ['Technical Support', 'Windows', 'macOS'],
                                        'Network Support': ['Networking', 'Cisco'],
                                        'Servers & Cloud': ['Linux', 'Windows Server', 'Active Directory', 'Docker',
                                                            'Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Database Administration']},
    },
    'Hardware Engineering': {
        'Laptop & PC Hardware': ['Computer Hardware', 'Laptop Repair', 'Motherboard Repair', 'Hardware Troubleshooting',
                                 'Hardware Testing', 'Quality Control', 'Electronics', 'Soldering'],
        'Mobile Device Hardware': ['Smartphone Repair', 'Motherboard Repair', 'Soldering', 'Hardware Troubleshooting'],
    },
    'Technology Business': {
        'Sales': ['Sales', 'Presales', 'CRM', 'Customer Service'],
        'Product': ['Product Management', 'Business Analysis', 'Data Analysis'],
        'Customer Success': ['Customer Success', 'Communication'],
    },
}
