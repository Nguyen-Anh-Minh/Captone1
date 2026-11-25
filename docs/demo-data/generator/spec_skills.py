# New dictionary skills (category from the existing set: Language/Framework/Tool/Cloud/Domain/Soft skill),
# their aliases, and ontology relations (same model as migration 0016: IMPLIES / SIMILAR / PREREQUISITE).
# Taxonomy groups are expressed as IMPLIES edges to an umbrella skill (e.g. Android ⇒ Mobile Development),
# so OKF "understands" the domain without a new table.
NEW_SKILLS = [
    # mobile development
    ('Mobile Development', 'Domain', 'mobile-development', ['mobile app development', 'phát triển ứng dụng di động', 'lập trình di động']),
    ('Android', 'Domain', 'mobile-development', ['android development', 'lập trình android', 'android app']),
    ('iOS', 'Domain', 'mobile-development', ['ios development', 'lập trình ios', 'ios app']),
    ('Android Studio', 'Tool', 'mobile-development', []),
    ('Xcode', 'Tool', 'mobile-development', []),
    ('Jetpack Compose', 'Framework', 'mobile-development', []),
    ('SwiftUI', 'Framework', 'mobile-development', []),
    ('UIKit', 'Framework', 'mobile-development', ['cocoa touch', 'cocoatouch']),
    ('Mobile UI', 'Domain', 'mobile-development', ['mobile ui design', 'ui mobile', 'giao diện di động']),
    ('Mobile Testing', 'Domain', 'quality-assurance', ['mobile app testing', 'kiểm thử ứng dụng di động', 'test app mobile']),
    ('Appium', 'Tool', 'quality-assurance', []),
    ('JSON', 'Domain', 'software-engineering', []),
    ('Debugging', 'Domain', 'software-engineering', ['debug', 'gỡ lỗi', 'debugging mobile app']),
    # hardware & device support
    ('Computer Hardware', 'Domain', 'hardware-support', ['phần cứng máy tính', 'pc hardware', 'lắp ráp máy tính']),
    ('Laptop Repair', 'Domain', 'hardware-support', ['sửa chữa laptop', 'sửa laptop']),
    ('Hardware Troubleshooting', 'Domain', 'hardware-support', ['chẩn đoán lỗi phần cứng', 'device diagnostics', 'chẩn đoán thiết bị']),
    ('Smartphone Repair', 'Domain', 'mobile-device-support', ['sửa chữa điện thoại', 'sửa chữa smartphone', 'sửa điện thoại']),
    ('Soldering', 'Domain', 'mobile-device-support', ['hàn linh kiện', 'hàn mạch', 'hàn chip']),
    ('Electronics', 'Domain', 'hardware-support', ['điện tử viễn thông', 'kỹ thuật điện tử']),
    ('Windows', 'Tool', 'it-support', ['windows 10', 'windows 11', 'cài đặt windows']),
    ('macOS', 'Tool', 'it-support', ['mac os']),
    ('Technical Support', 'Domain', 'it-support', ['hỗ trợ kỹ thuật', 'it support', 'helpdesk', 'it helpdesk']),
    ('Presales', 'Domain', 'tech-sales', ['tiền bán hàng', 'pre-sales']),
]

# Existing skills reused by the new jobs (already in 0002/0009), with their taxonomy group for the docs.
EXISTING_GROUPS = {
    'Kotlin': 'mobile-development', 'Swift': 'mobile-development', 'Dart': 'mobile-development',
    'Flutter': 'mobile-development', 'React Native': 'mobile-development', 'Firebase': 'mobile-development',
    'Java': 'software-engineering', 'REST API': 'software-engineering', 'Git': 'software-engineering',
    'JavaScript': 'web-development', 'TypeScript': 'web-development', 'React': 'web-development',
    'Node.js': 'web-development', 'NestJS': 'web-development', 'HTML': 'web-development', 'CSS': 'web-development',
    'Spring Boot': 'backend-development', 'SQL': 'data', 'MySQL': 'data', 'PostgreSQL': 'data', 'Python': 'data',
    'Power BI': 'data', 'Excel': 'data', 'Data Analysis': 'data', 'Machine Learning': 'ai', 'Deep Learning': 'ai',
    'PyTorch': 'ai', 'TensorFlow': 'ai', 'Docker': 'devops', 'Kubernetes': 'devops', 'Linux': 'devops',
    'AWS': 'devops', 'CI/CD': 'devops', 'Jenkins': 'devops', 'Networking': 'it-support', 'Bash': 'devops',
    'Manual Testing': 'quality-assurance', 'Selenium': 'quality-assurance', 'Postman': 'quality-assurance',
    'Jira': 'quality-assurance', 'Figma': 'design', 'UI/UX Design': 'design', 'Agile': 'process', 'Scrum': 'process',
    'Customer Service': 'customer-facing', 'Sales': 'customer-facing', 'Communication': 'soft-skill',
    'Teamwork': 'soft-skill', 'English': 'soft-skill', 'Problem Solving': 'soft-skill', 'Presentation': 'soft-skill',
    'Japanese': 'soft-skill', 'Leadership': 'soft-skill', 'FastAPI': 'backend-development', 'Unit Testing': 'quality-assurance',
}

RELATIONS = [
    # umbrella "mobile development"
    ('Android', 'Mobile Development', 'IMPLIES', 0.85), ('iOS', 'Mobile Development', 'IMPLIES', 0.85),
    ('Flutter', 'Mobile Development', 'IMPLIES', 0.8), ('React Native', 'Mobile Development', 'IMPLIES', 0.8),
    # platform tools / UI frameworks imply the platform
    ('Jetpack Compose', 'Android', 'IMPLIES', 0.8), ('Jetpack Compose', 'Kotlin', 'IMPLIES', 0.75),
    ('Android Studio', 'Android', 'IMPLIES', 0.5), ('SwiftUI', 'iOS', 'IMPLIES', 0.8), ('SwiftUI', 'Swift', 'IMPLIES', 0.75),
    ('UIKit', 'iOS', 'IMPLIES', 0.85), ('UIKit', 'Swift', 'IMPLIES', 0.6), ('Xcode', 'iOS', 'IMPLIES', 0.5),
    ('Android', 'Mobile UI', 'IMPLIES', 0.5), ('iOS', 'Mobile UI', 'IMPLIES', 0.5), ('Flutter', 'Mobile UI', 'IMPLIES', 0.5),
    ('Android', 'Debugging', 'IMPLIES', 0.4), ('iOS', 'Debugging', 'IMPLIES', 0.4),
    # cross-platform transfer: same domain, different stack
    ('Android', 'iOS', 'SIMILAR', 0.4), ('Jetpack Compose', 'SwiftUI', 'SIMILAR', 0.5),
    ('Android Studio', 'Xcode', 'SIMILAR', 0.4), ('Android', 'Flutter', 'SIMILAR', 0.35), ('iOS', 'Flutter', 'SIMILAR', 0.35),
    # foundations
    ('Kotlin', 'Android', 'PREREQUISITE', 0.35), ('Java', 'Android', 'PREREQUISITE', 0.3), ('Swift', 'iOS', 'PREREQUISITE', 0.35),
    ('REST API', 'JSON', 'IMPLIES', 0.6),
    # testing
    ('Appium', 'Mobile Testing', 'IMPLIES', 0.75), ('Mobile Testing', 'Manual Testing', 'IMPLIES', 0.6),
    ('Selenium', 'Appium', 'SIMILAR', 0.4),
    # hardware & device support
    ('Laptop Repair', 'Computer Hardware', 'IMPLIES', 0.8), ('Laptop Repair', 'Hardware Troubleshooting', 'IMPLIES', 0.7),
    ('Smartphone Repair', 'Hardware Troubleshooting', 'IMPLIES', 0.7), ('Smartphone Repair', 'Soldering', 'IMPLIES', 0.5),
    ('Computer Hardware', 'Hardware Troubleshooting', 'IMPLIES', 0.5), ('Laptop Repair', 'Smartphone Repair', 'SIMILAR', 0.5),
    ('Windows', 'macOS', 'SIMILAR', 0.4), ('Electronics', 'Smartphone Repair', 'PREREQUISITE', 0.3),
    ('Electronics', 'Soldering', 'PREREQUISITE', 0.3), ('Computer Hardware', 'Laptop Repair', 'PREREQUISITE', 0.3),
    ('Technical Support', 'Customer Service', 'IMPLIES', 0.5), ('Technical Support', 'Windows', 'IMPLIES', 0.4),
    ('Presales', 'Sales', 'IMPLIES', 0.6), ('Presales', 'Technical Support', 'SIMILAR', 0.4),
]
