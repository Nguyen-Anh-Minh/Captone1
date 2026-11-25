"""Validates docs/demo-data/recruitment/jobs-all.json against the real schema rules and writes
DATASET_VALIDATION_REPORT.md. Usage (repo root): python3 docs/demo-data/generator/validate300.py .
Exit code 1 when any check fails."""
from __future__ import annotations

import json
import os
import re
import sys
from collections import Counter
from datetime import datetime
from itertools import combinations

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
D = os.path.join(ROOT, 'docs/demo-data/recruitment')
MIG = os.path.join(ROOT, 'backend/core/src/migrations')
jobs = json.load(open(os.path.join(D, 'jobs-all.json'), encoding='utf-8'))
companies = json.load(open(os.path.join(D, 'companies.json'), encoding='utf-8'))

# dictionary = skills of 0002, 0009, 0023, 0026 (read from the migration sources, not assumed)
names = set()
for f in ['0002-seed-reference-data.ts', '0009-skill-dictionary-expansion.ts']:
    names |= set(re.findall(r"\['([^']+)', '(?:Language|Framework|Tool|Cloud|Domain|Soft skill)'\]", open(os.path.join(MIG, f), encoding='utf-8').read()))
for f in ['0023-demo-tech-jobs.ts', '0026-demo-jobs-300.ts']:
    src = open(os.path.join(MIG, f), encoding='utf-8').read()
    block = src[src.index('const SKILLS'):src.index('const RELATIONS')]
    names |= set(re.findall(r'\[\s*"([^"]+)",\s*"(?:Language|Framework|Tool|Cloud|Domain|Soft skill)"', block))

LEVELS = {'INTERNSHIP', 'FRESHER', 'PART_TIME', 'JUNIOR', 'MIDDLE', 'SENIOR'}          # JOB_TYPES (migration 0022)
REQUIRED = ['external_id', 'title', 'company_reference', 'company_name', 'company_website', 'industry', 'category',
            'subcategory', 'employment_type', 'job_level', 'location', 'work_mode', 'salary_min', 'salary_max',
            'salary_currency', 'experience_min', 'experience_max', 'education_required', 'vacancies', 'working_time',
            'summary', 'description', 'responsibilities', 'requirements', 'benefits', 'required_skills', 'normalized_skills',
            'domain_tags', 'keywords', 'source_type', 'published_at', 'deadline', 'status', 'is_demo']
DEMO_LABEL = 'Dữ liệu mô phỏng phục vụ đồ án – không phải thông báo tuyển dụng chính thức.'
REPAIR = {'Smartphone Repair', 'Laptop Repair', 'Motherboard Repair', 'Soldering'}
DEV = {'Android', 'iOS', 'Kotlin', 'Swift', 'Flutter', 'React Native', 'Mobile Development'}

checks: list[tuple[str, bool, str]] = []
def check(name, ok, detail=''):
    checks.append((name, bool(ok), detail))

check('Đúng 300 tin', len(jobs) == 300, str(len(jobs)))
for b in range(6):
    part = json.load(open(os.path.join(D, f'jobs-{b + 1:03d}.json'), encoding='utf-8'))
    check(f'jobs-{b + 1:03d}.json có 50 tin', len(part) == 50 and part == jobs[b * 50:(b + 1) * 50], str(len(part)))
ids = [j['external_id'] for j in jobs]
check('Không trùng external_id', len(ids) == len(set(ids)))
pairs = [(j['company_name'], j['title']) for j in jobs]
dup = [p for p, n in Counter(pairs).items() if n > 1]
check('Không trùng (công ty, tiêu đề) — khóa idempotent của import', not dup, str(dup[:3]))
missing = [(j['external_id'], k) for j in jobs for k in REQUIRED if j.get(k) in (None, '', [])]
check('Không thiếu field bắt buộc', not missing, str(missing[:5]))
check('job_level thuộc enum job_type (0022)', all(j['job_level'] in LEVELS for j in jobs))
check('source_type hợp lệ', all(j['source_type'] in ('REAL_SOURCE', 'SYNTHETIC_DEMO') for j in jobs))
check('salary_min <= salary_max', all(j['salary_min'] <= j['salary_max'] for j in jobs))
check('experience_min <= experience_max', all(j['experience_min'] <= j['experience_max'] for j in jobs))
pd = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00'))
check('deadline sau ngày đăng', all(pd(j['deadline']) > pd(j['published_at']) for j in jobs))
co_names = {c['name'] for c in companies}
check('company_name trỏ đúng công ty trong companies.json (khóa ngoại)', all(j['company_name'] in co_names for j in jobs))
fake = sorted({s for j in jobs for s in j['normalized_skills'] if s not in names})
check('Không có kỹ năng ngoài từ điển (0002/0009/0023/0026)', not fake, str(fake))
check('Mỗi tin có ít nhất 1 kỹ năng bắt buộc', all(j['required_skills'] for j in jobs))
mixed = [j['external_id'] for j in jobs if {s['skill'] for s in j['required_skills']} & REPAIR and {s['skill'] for s in j['required_skills']} & DEV]
check('Tin sửa chữa phần cứng không đòi kỹ năng lập trình di động (và ngược lại)', not mixed, str(mixed))
text = lambda j: '\n'.join([j['title'], j['summary'], j['description'], *j['requirements'], *j['benefits'], *j['responsibilities']])
check('Không chứa HTML/script', not any(re.search(r'<\s*/?\s*(script|iframe|a|div|img)\b|javascript:', text(j), re.I) for j in jobs))
check('Không lỗi mã hóa tiếng Việt (ký tự thay thế)', not any('�' in text(j) for j in jobs))
pii = [j['external_id'] for j in jobs if re.search(r'\b0\d{9}\b|@(?!sscip\.local)[\w-]+\.\w+', text(j))]
check('Không chứa số điện thoại/email cá nhân', not pii, str(pii[:5]))
new = [j for j in jobs if j['db_migration'] == '0026-demo-jobs-300']
check('Mỗi tin mới có nhãn dữ liệu mô phỏng', all(DEMO_LABEL in j['description'] for j in new))
check('30 tin của 0023 có ghi chú demo', all('không phải tin tuyển dụng chính thức' in j['description']
                                             for j in jobs if j['db_migration'] == '0023-demo-tech-jobs'))
bad_lines = [j['external_id'] for j in new for line in j['description'].split('\n')
             if ';' in line or re.match(r'^[-*\d.)\s]*\d', line.lstrip('- '))]
check('Văn bản không có ";" và không có dòng mở đầu bằng số (web cắt dòng theo các ký tự này)', not bad_lines, str(bad_lines[:5]))
logo_ok = all(c['logo'] or c['logo_source'] for c in companies)
check('Mỗi công ty có logo hoặc ghi rõ chưa có logo', logo_ok)
unverified_marked = [c['name'] for c in companies if not c['existing'] and c['verification'] != 'PENDING']
check('Công ty mới không bị đánh dấu VERIFIED', not unverified_marked, str(unverified_marked))

# near-duplicate texts: responsibilities Jaccard among postings of the same company
near = []
for a, b in combinations(jobs, 2):
    if a['company_name'] != b['company_name']:
        continue
    sa, sb = set(a['responsibilities']), set(b['responsibilities'])
    if sa and sb and len(sa & sb) / len(sa | sb) > 0.8 and a['job_level'] == b['job_level']:
        near.append((a['external_id'], b['external_id']))
check('Không có cặp tin cùng công ty, cùng cấp bậc trùng > 80% mô tả', not near, str(near[:5]))

ok = all(c[1] for c in checks)
def table(counter):
    return '\n'.join(f'| {k} | {v} |' for k, v in sorted(counter.items(), key=lambda kv: (-kv[1], str(kv[0]))))
skill_count = Counter(s for j in jobs for s in j['normalized_skills'])
report = f"""# DATASET_VALIDATION_REPORT

Sinh bởi `docs/demo-data/generator/validate300.py` trên `docs/demo-data/recruitment/jobs-all.json`.
Kết quả: **{'ĐẠT' if ok else 'KHÔNG ĐẠT'}** ({sum(c[1] for c in checks)}/{len(checks)} kiểm tra).

| Kiểm tra | Kết quả | Chi tiết |
|---|---|---|
""" + '\n'.join(f"| {n} | {'ĐẠT' if o else '**LỖI**'} | {d if not o else ''} |" for n, o, d in checks) + f"""

## Thống kê

### Theo nhóm ngành
| Nhóm | Số tin |
|---|---|
{table(Counter(j['category'] for j in jobs))}

### Theo cấp bậc (`job_type`)
| Cấp bậc | Số tin |
|---|---|
{table(Counter(j['job_level'] for j in jobs))}

### Theo hình thức làm việc
| Hình thức | Số tin |
|---|---|
{table(Counter(j['work_mode'] for j in jobs))}

### Theo loại hợp đồng
| Loại | Số tin |
|---|---|
{table(Counter(j['employment_type'] for j in jobs))}

### Theo địa điểm
| Địa điểm | Số tin |
|---|---|
{table(Counter(j['location'] for j in jobs))}

### Theo nguồn
| source_type | Số tin |
|---|---|
{table(Counter(j['source_type'] for j in jobs))}

### Theo công ty
| Công ty | Số tin |
|---|---|
{table(Counter(j['company_name'] for j in jobs))}

### 25 kỹ năng xuất hiện nhiều nhất
| Kỹ năng | Số tin |
|---|---|
{table(dict(skill_count.most_common(25)))}

Tổng số kỹ năng khác nhau được dùng: {len(skill_count)}. Từ điển (0002/0009/0023/0026): {len(names)} kỹ năng.
"""
open(os.path.join(D, 'DATASET_VALIDATION_REPORT.md'), 'w', encoding='utf-8').write(report)
for n, o, d in checks:
    print(('OK   ' if o else 'FAIL ') + n + ('' if o else '  ' + d))
sys.exit(0 if ok else 1)
