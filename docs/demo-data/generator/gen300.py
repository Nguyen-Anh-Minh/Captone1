"""Builds the 300-job demo dataset (docs/demo-data/recruitment) and migration 0026 from spec_*300.py.

Usage (repo root): python3 docs/demo-data/generator/gen300.py .
- 30 postings already in the database (migration 0023, docs/demo-data/jobs.json) are part of the 300.
- 270 new postings are generated deterministically (fixed seed) from the role catalogue: same input, same output.
Do not regenerate 0026 after it has run (migrations that ran are frozen): add a new migration instead.
"""
from __future__ import annotations

import hashlib
import json
import os
import random
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spec_companies300 import NEW_COMPANIES, EXISTING_KINDS, EXISTING_CITY  # noqa: E402
from spec_roles300 import ROLES, CATEGORY_TARGET_NEW, LEVEL_TARGET_NEW, IT, MB, HW, AI, INF, SAL  # noqa: E402
from spec_skills300 import NEW_SKILLS, EXTRA_ALIASES, RELATIONS, TAXONOMY  # noqa: E402
from spec_jobs import JOBS as OLD_SPEC  # noqa: E402  (the 30 postings of 0023, same order as jobs.json)

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'docs/demo-data/recruitment')
MIGRATION = os.path.join(ROOT, 'backend/core/src/migrations/0026-demo-jobs-300.ts')
BASE = datetime(2026, 11, 25, 1, 0, tzinfo=timezone.utc)
DEMO_LABEL = 'Dữ liệu mô phỏng phục vụ đồ án – không phải thông báo tuyển dụng chính thức.'
BENEFIT_NOTE = 'Quyền lợi trên là giả lập cho bản demo, không phải cam kết của doanh nghiệp.'
rng = random.Random(20261125)

LEVEL_LABEL = {'INTERNSHIP': 'Intern', 'FRESHER': 'Fresher', 'JUNIOR': 'Junior', 'MIDDLE': 'Middle', 'SENIOR': 'Senior',
               'PART_TIME': 'Part-time'}
EMPLOYMENT = {'INTERNSHIP': 'Thực tập', 'PART_TIME': 'Bán thời gian'}
EXP = {'INTERNSHIP': (0, 0), 'FRESHER': (0, 1), 'JUNIOR': (1, 2), 'MIDDLE': (3, 5), 'SENIOR': (5, 8)}
EXP_TEXT = {'INTERNSHIP': 'Không yêu cầu kinh nghiệm, sinh viên năm 3 hoặc năm 4',
            'FRESHER': 'Dưới 1 năm, chấp nhận mới tốt nghiệp',
            'JUNIOR': 'Từ 1 đến 2 năm kinh nghiệm ở vị trí tương đương',
            'MIDDLE': 'Từ 3 đến 5 năm kinh nghiệm ở vị trí tương đương',
            'SENIOR': 'Từ 5 năm kinh nghiệm, đã dẫn dắt kỹ thuật hoặc chuyên môn'}
EDU = {'dev': 'Tốt nghiệp Đại học ngành CNTT, Khoa học máy tính hoặc tương đương',
       'ai': 'Tốt nghiệp Đại học ngành CNTT, Toán - Tin, Thống kê hoặc tương đương',
       'support': 'Tốt nghiệp Cao đẳng trở lên ngành CNTT, Mạng máy tính',
       'tech': 'Tốt nghiệp Trung cấp trở lên ngành Điện tử, Kỹ thuật máy tính',
       'sales': 'Tốt nghiệp Cao đẳng trở lên, ưu tiên ngành Kinh tế, Marketing hoặc Kỹ thuật'}
SALARY = {  # (min, max) VND per month
    'dev': {'INTERNSHIP': (3_000_000, 6_000_000), 'FRESHER': (9_000_000, 14_000_000), 'JUNIOR': (14_000_000, 24_000_000),
            'MIDDLE': (24_000_000, 40_000_000), 'SENIOR': (40_000_000, 65_000_000)},
    'ai': {'INTERNSHIP': (4_000_000, 7_000_000), 'FRESHER': (10_000_000, 16_000_000), 'JUNIOR': (16_000_000, 28_000_000),
           'MIDDLE': (28_000_000, 45_000_000), 'SENIOR': (45_000_000, 75_000_000)},
    'support': {'INTERNSHIP': (2_500_000, 4_500_000), 'FRESHER': (8_000_000, 11_000_000), 'JUNIOR': (11_000_000, 17_000_000),
                'MIDDLE': (17_000_000, 28_000_000), 'SENIOR': (28_000_000, 45_000_000)},
    'tech': {'INTERNSHIP': (2_500_000, 4_000_000), 'FRESHER': (7_000_000, 10_000_000), 'JUNIOR': (10_000_000, 15_000_000),
             'MIDDLE': (15_000_000, 22_000_000), 'SENIOR': (22_000_000, 32_000_000)},
    'sales': {'INTERNSHIP': (3_000_000, 5_000_000), 'FRESHER': (7_000_000, 12_000_000), 'JUNIOR': (12_000_000, 18_000_000),
              'MIDDLE': (18_000_000, 30_000_000), 'SENIOR': (30_000_000, 50_000_000)},
}
LEVEL_RESP = {
    'INTERNSHIP': ['Làm task nhỏ dưới sự hướng dẫn của mentor và báo cáo tiến độ mỗi tuần',
                   'Tham gia buổi đào tạo nội bộ và hoàn thành bài tập cuối khóa',
                   'Học quy trình làm việc của nhóm qua dự án thực tế'],
    'FRESHER': ['Hoàn thành task được giao trong sprint với sự hỗ trợ của trưởng nhóm',
                'Tham gia chương trình đào tạo dành cho nhân sự mới',
                'Chủ động hỏi và ghi chép kiến thức để dùng lại cho nhóm'],
    'JUNIOR': ['Tự chịu trách nhiệm phần việc được giao từ phân tích đến bàn giao',
               'Tham gia ước lượng công việc và đề xuất giải pháp cho task của mình',
               'Hỗ trợ thành viên mới làm quen dự án'],
    'MIDDLE': ['Dẫn dắt kỹ thuật cho một nhóm nhỏ trong dự án', 'Review công việc của thành viên junior và đưa phản hồi',
               'Làm việc trực tiếp với khách hàng hoặc các phòng ban để chốt yêu cầu'],
    'SENIOR': ['Định hướng kỹ thuật và tiêu chuẩn chất lượng cho cả nhóm', 'Mentor và đánh giá năng lực thành viên trong nhóm',
               'Tham gia tuyển dụng và xây dựng lộ trình phát triển cho nhóm'],
}
SOFT = {'dev': ['Kỹ năng làm việc nhóm và giao tiếp rõ ràng', 'Chủ động, có trách nhiệm với công việc', 'Ham học hỏi công nghệ mới'],
        'ai': ['Tư duy phân tích và trình bày kết quả rõ ràng', 'Cẩn thận với dữ liệu', 'Chủ động tìm hiểu tài liệu mới'],
        'support': ['Thái độ phục vụ chuyên nghiệp', 'Bình tĩnh khi xử lý sự cố', 'Giao tiếp dễ hiểu với người không chuyên'],
        'tech': ['Trung thực, cẩn thận', 'Chịu khó, khéo tay', 'Lịch sự với khách hàng'],
        'sales': ['Giao tiếp tự tin', 'Chịu được áp lực doanh số', 'Chủ động chăm sóc khách hàng']}
BENEFITS = {
    'dev': ['Lương tháng 13 và thưởng theo kết quả dự án', 'Đóng BHXH, BHYT, BHTN theo quy định', 'Bảo hiểm sức khỏe cho nhân viên',
            'Cấp laptop và màn hình làm việc', 'Ngân sách đào tạo và thi chứng chỉ', 'Làm việc linh hoạt theo chính sách nhóm',
            'Xét tăng lương định kỳ', 'Hoạt động teambuilding và câu lạc bộ thể thao'],
    'ai': ['Lương tháng 13 và thưởng hiệu suất', 'Đóng BHXH, BHYT, BHTN theo quy định', 'Ngân sách máy chủ GPU cho thử nghiệm',
           'Hỗ trợ tham dự hội thảo chuyên ngành', 'Bảo hiểm sức khỏe', 'Xét tăng lương định kỳ', 'Thời gian học tập trong giờ làm'],
    'support': ['Lương tháng 13', 'Đóng BHXH, BHYT, BHTN theo quy định', 'Phụ cấp ca trực', 'Hỗ trợ thi chứng chỉ chuyên môn',
                'Cấp thiết bị làm việc', 'Xét tăng lương định kỳ', 'Môi trường làm việc ổn định'],
    'tech': ['Thưởng theo hiệu suất hằng tháng', 'Đóng BHXH, BHYT, BHTN sau thử việc', 'Phụ cấp ăn trưa và đồng phục',
             'Đào tạo kỹ thuật bởi hãng', 'Cấp đồ nghề sửa chữa', 'Lộ trình lên trưởng nhóm kỹ thuật', 'Xét tăng lương định kỳ'],
    'sales': ['Lương cứng và hoa hồng theo doanh số', 'Đóng BHXH, BHYT, BHTN sau thử việc', 'Phụ cấp điện thoại và đi lại',
              'Đào tạo sản phẩm và kỹ năng bán hàng', 'Thưởng thi đua theo quý', 'Lộ trình lên quản lý cửa hàng hoặc khu vực'],
}
INTERN_BENEFITS = ['Trợ cấp thực tập hằng tháng', 'Mentor hướng dẫn 1 kèm 1', 'Xác nhận thực tập cho nhà trường',
                   'Cơ hội trở thành nhân viên chính thức sau kỳ thực tập', 'Được dùng thiết bị của công ty trong thời gian thực tập']
OFFICE_TIME = ['Thứ 2 - Thứ 6, 8:00 - 17:30', 'Thứ 2 - Thứ 6, 8:30 - 18:00', 'Thứ 2 - Thứ 6, 9:00 - 18:00, linh hoạt giờ vào']
SHIFT_TIME = ['Xoay ca trong khung 8:00 - 22:00, nghỉ 1 ngày mỗi tuần', 'Ca sáng hoặc ca chiều, 8 tiếng mỗi ca']
INTERN_TIME = ['Tối thiểu 4 buổi mỗi tuần, linh hoạt theo lịch học', 'Toàn thời gian trong 3 tháng thực tập']
ALT_CITIES = ['Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Bình Dương', 'Huế', 'Nha Trang', 'Đồng Nai', 'Quảng Ninh']
PROCESS = 'Quy trình: sàng lọc hồ sơ, phỏng vấn chuyên môn, phỏng vấn với quản lý, nhận kết quả qua thông báo trên SS-CIP.'
APPLY = 'Cách ứng tuyển: bấm Ứng tuyển trên SS-CIP và chọn CV (PDF hoặc DOCX). Hồ sơ cần có CV và portfolio nếu có.'


def title_for(role, level, suffix):
    base = role['base']
    vn = bool(re.search(r'[^\x00-\x7f]', base))
    if level == 'INTERNSHIP':
        t = f'Thực tập sinh {base}'
    elif vn:
        t = base if level == 'JUNIOR' else f"{base} - {LEVEL_LABEL[level]}"
    else:
        t = {'FRESHER': f'Fresher {base}', 'JUNIOR': f'Junior {base}', 'MIDDLE': base, 'SENIOR': f'Senior {base}'}[level]
    return f'{t} {suffix}'.strip()


def lvl(base, level):
    return {'INTERNSHIP': max(1, base - 1), 'FRESHER': max(1, base - 1), 'JUNIOR': base,
            'MIDDLE': min(5, base + 1), 'SENIOR': min(5, base + 2)}[level]


def skill_line(name, level):
    if level >= 4:
        return f'Chuyên sâu về {name} (level {level}/5)'
    if level == 3:
        return f'Thành thạo {name} (level 3/5)'
    if level == 2:
        return f'Có kinh nghiệm thực tế về {name} (level 2/5)'
    return f'Có kiến thức cơ bản về {name} (level 1/5)'


# ------------------------------------------------------------------ companies
companies = []
for key, name, industry, city, website, size, kind, desc in NEW_COMPANIES:
    companies.append(dict(key=key, name=name, industry=industry, city=city, website=website, size=size, kind=kind,
                          description=desc, existing=False, logo=None, verification='PENDING',
                          logo_source='Chưa có logo: cần tải từ website chính thức ' + website,
                          owner=f'hr.{key}@sscip.local', facts_status='NOT VERIFIED (kiến thức công khai, chưa tra lại trong phiên)'))
old_companies = json.load(open(os.path.join(ROOT, 'docs/demo-data/companies.json'), encoding='utf-8'))
for c in old_companies:
    key, kind = EXISTING_KINDS[c['name']]
    companies.append(dict(key=key, name=c['name'], industry=c['industry'], city=EXISTING_CITY[key], website=c['website'],
                          size=c['size_range'], kind=kind, description=c['description'], existing=True, logo=c['logo_url'],
                          verification=c['verification_status'], owner=c['owner_email'],
                          logo_source=('Logo chính thức do người dùng lưu từ website công ty (migration 0024/0025)'
                                       if c['logo_url'] else 'Logo FPT có sẵn trong file Figma của nhóm'),
                          facts_status='VERIFIED (nguồn: ' + ', '.join(c['sources']) + ')'))
by_kind = defaultdict(list)
for c in companies:
    by_kind[c['kind']].append(c)
assert len(companies) == 40, len(companies)

# ------------------------------------------------------------------ slots per category and role
slots = []
for cat, n in CATEGORY_TARGET_NEW.items():
    roles = [r for r in ROLES if r['cat'] == cat]
    for i in range(n):
        slots.append(roles[i % len(roles)])
assert len(slots) == 270

# levels: fewest-allowed first, then the level with most quota left
remaining = dict(LEVEL_TARGET_NEW)
order = sorted(range(len(slots)), key=lambda i: (len(slots[i]['levels']), rng.random()))
levels = [None] * len(slots)
for i in order:
    allowed = [l for l in slots[i]['levels'] if remaining[l] > 0] or slots[i]['levels']
    best = max(allowed, key=lambda l: (remaining[l], -slots[i]['levels'].index(l)))
    levels[i] = best
    remaining[best] -= 1
# repair: swap levels between slots until every quota is exact
for _ in range(2000):
    over = [l for l, v in remaining.items() if v < 0]
    under = [l for l, v in remaining.items() if v > 0]
    if not over and not under:
        break
    lo, lu = (over or [None])[0], (under or [None])[0]
    done = False
    for i in range(len(slots)):
        if levels[i] == lo and lu in slots[i]['levels']:
            levels[i] = lu; remaining[lo] += 1; remaining[lu] -= 1; done = True; break
    if not done:
        for i in range(len(slots)):           # two-step: i: lo -> x, j: x -> lu
            if levels[i] != lo:
                continue
            for x in slots[i]['levels']:
                for j in range(len(slots)):
                    if j != i and levels[j] == x and lu in slots[j]['levels']:
                        levels[i], levels[j] = x, lu; remaining[lo] += 1; remaining[lu] -= 1; done = True; break
                if done: break
            if done: break
    assert done, (remaining,)
assert all(v == 0 for v in remaining.values()), remaining

# ------------------------------------------------------------------ build the 270 postings
used = Counter()
seen_titles = set()
stack_turn = Counter()
jobs = []
for idx, (role, level) in enumerate(zip(slots, levels)):
    stack = role['stacks'][stack_turn[role['key']] % len(role['stacks'])]
    stack_turn[role['key']] += 1
    title = title_for(role, level, stack[0])
    pool = [c for k in role['kinds'] for c in by_kind[k]]
    pool.sort(key=lambda c: (used[c['key']], rng.random()))
    company = next((c for c in pool if (title, c['key']) not in seen_titles), pool[0])
    seen_titles.add((title, company['key']))
    used[company['key']] += 1
    band = role['band']
    # place and mode
    city = company['city']
    if company['kind'] in ('retail', 'telco') and rng.random() < 0.35:
        city = rng.choice(ALT_CITIES)
    mode = 'Onsite'
    if role['remote_ok'] and level != 'INTERNSHIP':
        mode = rng.choice(['Onsite', 'Hybrid', 'Hybrid', 'Remote'])
    elif band in ('dev', 'ai') and level not in ('INTERNSHIP',) and rng.random() < 0.3:
        mode = 'Hybrid'
    # skills
    req = [(n, lvl(b, level)) for n, b in role['req'] + stack[1]]
    seen = set()
    req = [(n, l) for n, l in req if not (n in seen or seen.add(n))]
    pref_names = [p for p in role['pref'] + stack[2] if p not in seen]
    soft = {'dev': 'Teamwork', 'ai': 'English', 'support': 'Communication', 'tech': 'Teamwork', 'sales': 'Presentation'}[band]
    if soft not in seen and soft not in pref_names:
        pref_names.append(soft)
    pref = [(n, 1 if level in ('INTERNSHIP', 'FRESHER') else 2) for n in pref_names[:3]]
    # text
    k = rng.randint(min(5, len(role['resp'])), min(7, len(role['resp'])))
    resp = rng.sample(role['resp'], k) + [rng.choice(LEVEL_RESP[level])]
    exp_min, exp_max = EXP[level]
    reqs = ([skill_line(n, l) for n, l in req] + rng.sample(role['reqtext'], min(2, len(role['reqtext'])))
            + [rng.choice(SOFT[band])])
    prefs = list(role['preftext']) + [f'Biết thêm {n}' for n, _ in pref[:2]]
    benefits = (INTERN_BENEFITS[:4] if level == 'INTERNSHIP' else rng.sample(BENEFITS[band], 5))
    lo_s, hi_s = SALARY[band][level]
    step = 500_000
    smin = lo_s + step * rng.randint(0, 2)
    smax = max(smin + 2 * step, hi_s - step * rng.randint(0, 2))
    if level == 'INTERNSHIP':
        time = rng.choice(INTERN_TIME)
    elif company['kind'] == 'retail' and band in ('tech', 'sales'):
        time = rng.choice(SHIFT_TIME)
    else:
        time = rng.choice(OFFICE_TIME)
    vacancies = rng.randint(2, 6) if level in ('INTERNSHIP', 'FRESHER') else rng.randint(1, 3)
    created = BASE - timedelta(days=rng.randint(0, 20), hours=rng.randint(0, 20))
    deadline = created + timedelta(days=rng.choice([21, 30, 30, 45, 60]))
    summary = (f"{company['name']} tuyển {title} cho nhóm {role['sub']}, làm việc tại {city}"
               f"{' (hybrid)' if mode == 'Hybrid' else ' (từ xa)' if mode == 'Remote' else ''}.")
    jobs.append(dict(role=role, level=level, company=company, title=title, city=city, mode=mode, req=req, pref=pref,
                     resp=resp, reqs=reqs, prefs=prefs, benefits=benefits, smin=smin, smax=smax, time=time,
                     vacancies=vacancies, created=created, deadline=deadline, summary=summary,
                     exp=(exp_min, exp_max), stack=stack[0]))


def db_text(j):
    c = j['company']
    desc = '\n'.join([j['summary'], *[f'- {r}' for r in j['resp']], f"Hình thức làm việc: {j['mode']}",
                      f"Thời gian làm việc: {j['time']}", f"Số lượng tuyển: {j['vacancies']} người",
                      f"Địa điểm làm việc: {j['city']}", APPLY, PROCESS, DEMO_LABEL])
    req = '\n'.join([*[f'- {r}' for r in j['reqs']], f"Kinh nghiệm: {EXP_TEXT[j['level']]}",
                     f"Bằng cấp: {EDU[j['role']['band']]}", *[f'- Ưu tiên: {p}' for p in j['prefs']]])
    ben = '\n'.join([*[f'- {b}' for b in j['benefits']], BENEFIT_NOTE])
    return desc, req, ben


def iso(d):
    return d.strftime('%Y-%m-%dT%H:%M:%SZ')


# ------------------------------------------------------------------ dataset JSON (30 old + 270 new)
CAT_OF_OLD = {  # category of the 30 postings of 0023 in the 6-group scheme
    1: IT, 2: IT, 3: IT, 4: IT, 5: IT, 6: INF, 7: AI, 8: AI, 9: INF, 10: IT, 11: IT, 12: IT, 13: HW, 14: HW, 15: HW,
    16: INF, 17: HW, 18: SAL, 19: SAL, 20: SAL, 21: HW, 22: MB, 23: MB, 24: MB, 25: MB, 26: MB, 27: MB, 28: MB, 29: MB, 30: SAL}
OLD_FAMILY = {1: 'frontend', 2: 'java', 3: 'fullstack', 4: 'qa', 5: 'uiux', 6: 'devops', 7: 'da', 8: 'aieng', 9: 'itsupport',
              10: 'python', 11: 'java', 12: 'autotest', 13: 'laptoprepair', 14: 'pcassembly', 15: 'warranty', 16: 'helpdesk',
              17: 'techsupporteng', 18: 'pcproduct', 19: 'salesengineer', 20: 'presales', 21: 'pcassembly', 22: 'android',
              23: 'ios', 24: 'flutter', 25: 'mobiletest', 26: 'phonerepair', 27: 'phonerepair', 28: 'androidsupport',
              29: 'phoneproduct', 30: 'phonesales'}
old_jobs = json.load(open(os.path.join(ROOT, 'docs/demo-data/jobs.json'), encoding='utf-8'))
old_skills = json.load(open(os.path.join(ROOT, 'docs/demo-data/job_skills.json'), encoding='utf-8'))
co_by_name = {c['name']: c for c in companies}
dataset = []
for i, o in enumerate(old_jobs, 1):
    sk = [s for s in old_skills if s['job_id'] == o['id']]
    c = co_by_name[o['company_name']]
    dataset.append({
        'external_id': f'SSCIP-DEMO-{i:04d}', 'title': o['job_title'], 'company_reference': c['key'],
        'company_name': c['name'], 'company_logo_path': c['logo'], 'company_logo_source': c['logo_source'],
        'company_website': c['website'], 'industry': c['industry'], 'category': CAT_OF_OLD[i], 'subcategory': o['subcategory'],
        'employment_type': o['employment_type'], 'job_level': o['job_level_code'], 'location': o['location'],
        'work_mode': 'Onsite', 'salary_min': o['salary_min'], 'salary_max': o['salary_max'], 'salary_currency': 'VND',
        'experience_min': o['experience_months'] // 12, 'experience_max': max(o['experience_months'] // 12, o['experience_months'] // 12 + (0 if o['experience_months'] == 0 else 2)),
        'education_required': o['education_required'], 'vacancies': o['vacancy'], 'working_time': o['working_time'],
        'summary': o['job_summary'], 'description': o['job_description'], 'responsibilities': o['responsibilities'],
        'requirements': o['requirements'], 'preferred_qualifications': o['preferred_qualifications'], 'benefits': o['benefits'],
        'required_skills': [{'skill': s['skill'], 'min_level': s['min_proficiency']} for s in sk if s['requirement'] == 'REQUIRED'],
        'preferred_skills': [{'skill': s['skill'], 'min_level': s['min_proficiency']} for s in sk if s['requirement'] == 'PREFERRED'],
        'normalized_skills': [s['skill'] for s in sk], 'domain_tags': o['domain_tags'], 'keywords': o['keywords'],
        'source_type': 'SYNTHETIC_DEMO', 'source_url': None, 'collected_at': None, 'published_at': o['created_at'],
        'deadline': o['deadline'], 'status': 'active', 'is_demo': True, 'db_migration': '0023-demo-tech-jobs',
        'role_family': OLD_FAMILY[i], 'field': OLD_SPEC[i - 1]['field'],
    })
for n, j in enumerate(jobs, 31):
    c = j['company']
    desc, req, ben = db_text(j)
    dataset.append({
        'external_id': f'SSCIP-DEMO-{n:04d}', 'title': j['title'], 'company_reference': c['key'], 'company_name': c['name'],
        'company_logo_path': c['logo'], 'company_logo_source': c['logo_source'], 'company_website': c['website'],
        'industry': c['industry'], 'category': j['role']['cat'], 'subcategory': j['role']['sub'],
        'employment_type': EMPLOYMENT.get(j['level'], 'Toàn thời gian'), 'job_level': j['level'], 'location': j['city'],
        'work_mode': j['mode'], 'salary_min': j['smin'], 'salary_max': j['smax'], 'salary_currency': 'VND',
        'experience_min': j['exp'][0], 'experience_max': j['exp'][1], 'education_required': EDU[j['role']['band']],
        'vacancies': j['vacancies'], 'working_time': j['time'], 'summary': j['summary'], 'description': desc,
        'responsibilities': j['resp'], 'requirements': j['reqs'], 'preferred_qualifications': j['prefs'],
        'benefits': j['benefits'] + [BENEFIT_NOTE],
        'required_skills': [{'skill': s, 'min_level': l} for s, l in j['req']],
        'preferred_skills': [{'skill': s, 'min_level': l} for s, l in j['pref']],
        'normalized_skills': [s for s, _ in j['req']] + [s for s, _ in j['pref']],
        'domain_tags': j['role']['tags'], 'keywords': j['role']['kw'] + ([j['stack'].strip('()').lower()] if j['stack'] else []),
        'source_type': 'SYNTHETIC_DEMO', 'source_url': None, 'collected_at': None, 'published_at': iso(j['created']),
        'deadline': iso(j['deadline']), 'status': 'active', 'is_demo': True, 'db_migration': '0026-demo-jobs-300',
        'role_family': j['role']['key'], 'field': j['role']['field'],
        '_db': {'field': j['role']['field'], 'is_remote': j['mode'] == 'Remote', 'experience_months': j['exp'][0] * 12,
                'description': desc, 'requirements': req, 'benefits': ben},
    })
assert len(dataset) == 300

# ------------------------------------------------------------------ write files
os.makedirs(OUT, exist_ok=True)
def dump(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1); f.write('\n')
public = [{k: v for k, v in d.items() if k != '_db'} for d in dataset]
for b in range(6):
    dump(f'jobs-{b + 1:03d}.json', public[b * 50:(b + 1) * 50])
dump('jobs-all.json', public)
dump('companies.json', [{k: c[k] for k in ('key', 'name', 'industry', 'city', 'website', 'size', 'kind', 'description',
                                           'existing', 'logo', 'logo_source', 'verification', 'owner', 'facts_status')}
                        for c in companies])
dump('skills.json', [{'canonical_name': n, 'category': cat, 'group': g, 'is_new_in_0026': True} for n, cat, g, _ in NEW_SKILLS])
dump('skill-aliases.json', [{'skill': n, 'alias': a} for n, _, _, al in NEW_SKILLS for a in al] + [{'skill': n, 'alias': a} for n, a in EXTRA_ALIASES])
dump('skill-relations.json', [{'skill': a, 'related_skill': b, 'relation': r, 'weight': w} for a, b, r, w in RELATIONS])
dump('skill-taxonomy.json', TAXONOMY)
dump('sources.json', [{'company': c['name'], 'website': c['website'], 'facts': c['facts_status'], 'logo': c['logo_source']}
                      for c in companies])
manifest = {
    'generated_at': iso(BASE), 'generator': 'docs/demo-data/generator/gen300.py', 'seed': 20261125, 'total_jobs': len(public),
    'files': {f'jobs-{b + 1:03d}.json': 50 for b in range(6)} | {'jobs-all.json': 300},
    'by_category': Counter(d['category'] for d in public), 'by_level': Counter(d['job_level'] for d in public),
    'by_source_type': Counter(d['source_type'] for d in public), 'companies': len(companies),
    'sha256_jobs_all': hashlib.sha256(json.dumps(public, ensure_ascii=False, sort_keys=True).encode()).hexdigest(),
}
dump('dataset-manifest.json', manifest)

# ------------------------------------------------------------------ migration 0026 (only the 270 new postings)
new_rows = [d for d in dataset if d['db_migration'] == '0026-demo-jobs-300']
ts_companies = [{'owner': c['owner'], 'name': c['name'], 'industry': c['industry'], 'size': c['size'], 'location': c['city'],
                 'website': c['website'], 'description': c['description'] + ' Tin tuyển dụng của công ty trên SS-CIP là dữ liệu mô phỏng của đồ án.'}
                for c in companies if not c['existing']]
ts_jobs = [{'ref': d['external_id'], 'company': d['company_name'], 'title': d['title'], 'type': d['job_level'],
            'field': d['_db']['field'], 'location': d['location'], 'remote': d['_db']['is_remote'],
            'salary': [d['salary_min'], d['salary_max']], 'experienceMonths': d['_db']['experience_months'],
            'description': d['_db']['description'], 'requirements': d['_db']['requirements'], 'benefits': d['_db']['benefits'],
            'deadlineDays': (datetime.fromisoformat(d['deadline'].replace('Z', '+00:00')) - datetime.fromisoformat(d['published_at'].replace('Z', '+00:00'))).days,
            'ageDays': (BASE - datetime.fromisoformat(d['published_at'].replace('Z', '+00:00'))).days,
            'skills': [[s['skill'], 'REQUIRED', s['min_level']] for s in d['required_skills']]
                      + [[s['skill'], 'PREFERRED', s['min_level']] for s in d['preferred_skills']]} for d in new_rows]
js = lambda x: json.dumps(x, ensure_ascii=False, indent=1)
ts = f"""import * as bcrypt from 'bcryptjs';
import {{ randomUUID }} from 'crypto';
import {{ MigrationInterface, QueryRunner }} from 'typeorm';
import {{ contentHash }} from '../modules/jobs/domain/job-rules';

/**
 * 300-job demo board (docs/demo-data/recruitment): adds 270 postings to the 30 of 0023, 31 real companies
 * (PENDING: not verified employers on the platform, no logo yet), {len(NEW_SKILLS)} dictionary skills with aliases and
 * {len(RELATIONS)} ontology relations. Every posting is SYNTHETIC_DEMO and says so in its text.
 * Idempotent: companies are found by owner email, postings by (company, title) — re-running adds nothing.
 * Dictionary/ontology rows are added in every environment (like 0009/0016); companies and postings only outside
 * production. GENERATED by docs/demo-data/generator/gen300.py. HR accounts: <owner email> / Business@12345.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];
type Req = 'REQUIRED' | 'PREFERRED';
interface DemoCompany {{ owner: string; name: string; industry: string; size: string | null; location: string; website: string;
  description: string }}
interface DemoJob {{ ref: string; company: string; title: string; type: string; field: string; location: string; remote: boolean;
  salary: number[]; experienceMonths: number; description: string; requirements: string; benefits: string;
  deadlineDays: number; ageDays: number; skills: [string, Req, number][] }}

const BUSINESS_PASSWORD = 'Business@12345';
const DAY_MS = 86_400_000;
const SKILLS: [name: string, category: string, aliases: string[]][] = {js([[n, cat, al] for n, cat, _, al in NEW_SKILLS])};
const EXTRA_ALIASES: [skill: string, alias: string][] = {js([list(a) for a in EXTRA_ALIASES])};
const RELATIONS: Rel[] = {js([list(r) for r in RELATIONS])};
const COMPANIES: DemoCompany[] = {js(ts_companies)};
const JOBS: DemoJob[] = {js(ts_jobs)};

const marks = (n: number) => Array(n).fill('?').join(', ');
const OWNERS = COMPANIES.map((c) => c.owner);

export class DemoJobs3001794000000026 implements MigrationInterface {{
  name = 'DemoJobs3001794000000026';

  async up(q: QueryRunner): Promise<void> {{
    await q.query(`INSERT IGNORE INTO skills (canonical_name, category) VALUES ${{SKILLS.map(() => '(?, ?)').join(', ')}}`,
      SKILLS.flatMap(([name, category]) => [name, category]));
    for (const [name, , aliases] of SKILLS) {{
      for (const alias of aliases) {{
        await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
      }}
    }}
    for (const [name, alias] of EXTRA_ALIASES) {{
      await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
    }}
    for (const [a, b, relation, weight] of RELATIONS) {{
      await q.query(
        `INSERT IGNORE INTO skill_relations (skill_id, related_skill_id, relation, weight)
         SELECT x.id, y.id, ?, ? FROM skills x JOIN skills y ON y.canonical_name = ? WHERE x.canonical_name = ?`,
        [relation, weight, b, a],
      );
    }}
    if (process.env.NODE_ENV === 'production') return;

    const skillRows: {{ id: number; name: string }}[] = await q.query(`SELECT id, canonical_name AS name FROM skills`);
    const skillIds = new Map(skillRows.map((r) => [r.name, Number(r.id)]));
    const hash = await bcrypt.hash(BUSINESS_PASSWORD, 10);
    for (const c of COMPANIES) {{
      const [existing] = await q.query(`SELECT id FROM users WHERE email = ?`, [c.owner]);
      if (existing) continue;
      const ownerId = randomUUID();
      await q.query(
        `INSERT INTO users (id, email, password_hash, role_id, full_name, status, email_verified_at)
         VALUES (?, ?, ?, 2, ?, 'ACTIVE', UTC_TIMESTAMP(3))`, [ownerId, c.owner, hash, `Tuyển dụng ${{c.name}} (demo)`]);
      await q.query(
        `INSERT INTO companies (id, owner_user_id, name, industry, size_range, location, website, description, logo_url,
           verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'PENDING')`,
        [randomUUID(), ownerId, c.name, c.industry, c.size, c.location, c.website, c.description]);
    }}
    const companyRows: {{ id: string; name: string }}[] = await q.query(`SELECT id, name FROM companies`);
    const companyIds = new Map(companyRows.map((r) => [r.name, r.id]));
    const now = Date.now();
    for (const j of JOBS) {{
      const companyId = companyIds.get(j.company);
      if (!companyId) throw new Error(`0026: company "${{j.company}}" not found (${{j.ref}})`);
      const [dup] = await q.query(`SELECT id FROM job_postings WHERE company_id = ? AND title = ?`, [companyId, j.title]);
      if (dup) continue;
      const skills = j.skills.map(([name, requirement, min]) => {{
        const skillId = skillIds.get(name);
        if (!skillId) throw new Error(`0026: skill "${{name}}" is missing from the dictionary (${{j.ref}})`);
        return {{ skillId, requirement, min }};
      }});
      const jobId = randomUUID();
      const publishedAt = new Date(now - j.ageDays * DAY_MS);
      await q.query(
        `INSERT INTO job_postings (id, company_id, title, job_type, field, location, is_remote, salary_min, salary_max,
           description, requirements, benefits, experience_months, status, content_hash, published_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?, ?)`,
        [jobId, companyId, j.title, j.type, j.field, j.location, j.remote, j.salary[0], j.salary[1], j.description,
          j.requirements, j.benefits, j.experienceMonths,
          contentHash({{ title: j.title, description: j.description, requirements: j.requirements,
            experienceMonths: j.experienceMonths, skills }}),
          publishedAt, new Date(now + Math.max(7, j.deadlineDays - j.ageDays) * DAY_MS)]);
      for (const s of skills) {{
        await q.query(`INSERT INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, ?)`,
          [jobId, s.skillId, s.requirement, s.min]);
      }}
    }}
  }}

  /** Removes exactly this batch: postings by (company, title) of JOBS, then the 31 owners (cascade: their companies). */
  async down(q: QueryRunner): Promise<void> {{
    for (const j of JOBS) {{
      const jobs = `SELECT p.id FROM job_postings p JOIN companies c ON c.id = p.company_id WHERE c.name = ? AND p.title = ?`;
      await q.query(`DELETE FROM company_reviews WHERE application_id IN (SELECT id FROM applications WHERE job_id IN (${{jobs}}))`,
        [j.company, j.title]);
      await q.query(`DELETE FROM applications WHERE job_id IN (${{jobs}})`, [j.company, j.title]);
      await q.query(`DELETE FROM mock_interview_sessions WHERE job_id IN (${{jobs}})`, [j.company, j.title]);
      await q.query(`DELETE p FROM job_postings p JOIN companies c ON c.id = p.company_id WHERE c.name = ? AND p.title = ?`,
        [j.company, j.title]);
    }}
    const users = `SELECT id FROM users WHERE email IN (${{marks(OWNERS.length)}})`;
    await q.query(`DELETE FROM company_reviews WHERE company_id IN (SELECT id FROM companies WHERE owner_user_id IN (${{users}}))`, OWNERS);
    await q.query(`DELETE FROM application_status_history WHERE changed_by IN (${{users}})`, OWNERS);
    await q.query(`DELETE FROM users WHERE email IN (${{marks(OWNERS.length)}})`, OWNERS);
    for (const [a, b, relation] of RELATIONS) {{
      await q.query(
        `DELETE r FROM skill_relations r JOIN skills x ON x.id = r.skill_id JOIN skills y ON y.id = r.related_skill_id
         WHERE x.canonical_name = ? AND y.canonical_name = ? AND r.relation = ? AND r.source = 'SEED'`, [a, b, relation]);
    }}
    const aliases = [...SKILLS.flatMap(([, , al]) => al), ...EXTRA_ALIASES.map(([, alias]) => alias)];
    await q.query(`DELETE FROM skill_aliases WHERE alias IN (${{marks(aliases.length)}})`, aliases);
    const names = SKILLS.map(([name]) => name);
    await q.query(
      `DELETE FROM skills WHERE canonical_name IN (${{marks(names.length)}})
         AND id NOT IN (SELECT skill_id FROM student_skills) AND id NOT IN (SELECT skill_id FROM cv_skills)
         AND id NOT IN (SELECT skill_id FROM job_skills) AND id NOT IN (SELECT skill_id FROM skill_roadmap_items)
         AND id NOT IN (SELECT skill_id FROM skill_trends) AND id NOT IN (SELECT skill_id FROM skill_rubrics)
         AND id NOT IN (SELECT skill_id FROM skill_assessment_attempts) AND id NOT IN (SELECT skill_id FROM learning_progress)
         AND id NOT IN (SELECT skill_id FROM skill_learning_plans)
         AND id NOT IN (SELECT related_skill_id FROM skill_relations) AND id NOT IN (SELECT skill_id FROM skill_relations)`, names);
  }}
}}
"""
os.makedirs(os.path.dirname(MIGRATION), exist_ok=True)
with open(MIGRATION, 'w', encoding='utf-8') as f:
    f.write(ts)
print('ok', len(public), 'jobs,', len(companies), 'companies,', len(NEW_SKILLS), 'skills,', len(RELATIONS), 'relations')
print('levels', dict(Counter(d['job_level'] for d in public)))
print('categories', dict(Counter(d['category'] for d in public)))
print('companies used', dict(used))
