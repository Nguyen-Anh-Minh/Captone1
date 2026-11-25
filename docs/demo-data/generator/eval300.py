"""Runs the REAL OKF engine (backend/ai/okf/engine.py) and the adjacent-domain rule (app/services/adjacent.py) on the
300-job dataset with synthetic candidates, and writes MATCHING_EVALUATION_REPORT.md + matching-eval.json.
Usage (repo root, Python with the AI service requirements): python3 docs/demo-data/generator/eval300.py .

Honesty notes written into the report:
- candidates are synthetic; relevance labels are the role families each persona targets, chosen by the author
  BEFORE running (RELEVANT below), not judged by people -> Precision/Recall/NDCG are self-labelled, indicative only;
- latency is the pure engine call (no DB, no network), measured on the machine that runs this script;
- recommendation types (DIRECT_MATCH, ...) are a PROPOSED rule computed from real OKF outputs, not a feature.
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
import time
import types
from collections import Counter

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
sys.path.insert(0, os.path.join(ROOT, 'backend/ai'))
for m in ('aiomysql', 'pymysql'):          # the normaliser module imports the DB layer; not used here
    sys.modules.setdefault(m, types.ModuleType(m))
from okf.engine import VERSION, match  # noqa: E402
from app.services import adjacent  # noqa: E402
from app.services.skill_normalizer import SkillDictionary  # noqa: E402

D = os.path.join(ROOT, 'docs/demo-data/recruitment')
MIG = os.path.join(ROOT, 'backend/core/src/migrations')
jobs = json.load(open(os.path.join(D, 'jobs-all.json'), encoding='utf-8'))

# ---------------------------------------------------------------- ontology + dictionary from the migration sources
rels = []
src = open(os.path.join(MIG, '0016-skill-ontology.ts'), encoding='utf-8').read()
for kind, body in re.findall(r"\.\.\.(IMPLIES|SIMILAR|PREREQ)\(\[(.*?)\]\),", src, re.S):
    for m in re.finditer(r"\['([^']+)', '([^']+)'(?:, ([\d.]+))?\]", body):
        k = {'IMPLIES': 'IMPLIES', 'SIMILAR': 'SIMILAR', 'PREREQ': 'PREREQUISITE'}[kind]
        rels.append({'from': m.group(1), 'to': m.group(2), 'relation': k,
                     'weight': float(m.group(3)) if m.group(3) else (0.8 if k == 'IMPLIES' else 0.3)})
n0016 = len(rels)
for f in ('0023-demo-tech-jobs.ts', '0026-demo-jobs-300.ts'):
    s = open(os.path.join(MIG, f), encoding='utf-8').read()
    block = s[s.index('const RELATIONS'):s.index('const COMPANIES')]
    for a, b, r, w in re.findall(r'\[\s*"([^"]+)",\s*"([^"]+)",\s*"(IMPLIES|SIMILAR|PREREQUISITE)",\s*([\d.]+)\s*\]', block):
        rels.append({'from': a, 'to': b, 'relation': r, 'weight': float(w)})

skills, aliases, sid = [], [], {}
def add_skill(name):
    if name not in sid:
        sid[name] = len(sid) + 1; skills.append((sid[name], name))
for f in ('0002-seed-reference-data.ts', '0009-skill-dictionary-expansion.ts'):
    s = open(os.path.join(MIG, f), encoding='utf-8').read()
    for n in re.findall(r"\['([^']+)', '(?:Language|Framework|Tool|Cloud|Domain|Soft skill)'\]", s):
        add_skill(n)
    for n, a in re.findall(r"\['([^']+)', '([^']+)'\]", s[s.index('const ALIASES'):]):
        if n in sid:
            aliases.append((sid[n], a))
for f in ('0023-demo-tech-jobs.ts', '0026-demo-jobs-300.ts'):
    s = open(os.path.join(MIG, f), encoding='utf-8').read()
    block = s[s.index('const SKILLS'):s.index('const RELATIONS') if 'const EXTRA_ALIASES' not in s else s.index('const EXTRA_ALIASES')]
    for n, _, al in re.findall(r'\[\s*"([^"]+)",\s*"([^"]+)",\s*\[(.*?)\]\s*\]', block, re.S):
        add_skill(n)
        aliases += [(sid[n], a) for a in re.findall(r'"([^"]+)"', al)]
    if 'const EXTRA_ALIASES' in s:
        block = s[s.index('const EXTRA_ALIASES'):s.index('const RELATIONS')]
        aliases += [(sid[n], a) for n, a in re.findall(r'\[\s*"([^"]+)",\s*"([^"]+)"\s*\]', block)]
dictionary = SkillDictionary.from_rows(skills, aliases)
dictionary.fuzzy_threshold = 101   # exact dictionary only, like the CV list path; no fuzzy guesses in the report
canon = lambda raw: dictionary.names.get(dictionary.normalize(raw)) if dictionary.normalize(raw) else None

# ---------------------------------------------------------------- personas (synthetic) and their target families
PERSONAS = {
    'android_dev': (['Android Development', 'Kotlin', 'Java', 'Android SDK', 'Android Studio', 'Firebase', 'REST API', 'Git',
                     'Mobile UI', 'Mobile App Debugging', 'Object-oriented Programming'], 'Công nghệ thông tin, lập trình Android'),
    'ios_dev': (['iOS', 'Swift', 'Xcode', 'UIKit', 'SwiftUI', 'REST API', 'Git'], 'Công nghệ thông tin, lập trình iOS'),
    'react_fe': (['ReactJS', 'JS', 'TS', 'HTML', 'CSS', 'Git', 'Figma'], 'Công nghệ thông tin, frontend'),
    'java_be': (['Java', 'Spring Boot', 'SQL', 'MySQL', 'REST API', 'Git', 'OOP', 'Docker'], 'Công nghệ thông tin, backend'),
    'data_analyst': (['SQL', 'Excel', 'Power BI', 'Python', 'Data Analysis'], 'Công nghệ thông tin, phân tích dữ liệu'),
    'ml_student': (['Python', 'Machine Learning', 'Deep Learning', 'PyTorch', 'NumPy', 'Pandas'], 'Công nghệ thông tin, AI'),
    'laptop_tech': (['Sửa chữa laptop', 'Computer Hardware', 'Windows', 'Hardware Troubleshooting', 'Soldering'],
                    'Phần cứng - Thiết bị CNTT, kỹ thuật viên'),
    'phone_tech': (['Sửa chữa điện thoại', 'Hàn linh kiện', 'Hardware Troubleshooting', 'Customer Service'],
                   'Thiết bị di động, kỹ thuật viên'),
    'helpdesk': (['Helpdesk', 'Windows', 'Networking', 'Communication', 'Customer Service'], 'Công nghệ thông tin, hỗ trợ kỹ thuật'),
    'devops': (['Linux', 'Docker', 'Kubernetes', 'CI/CD', 'AWS', 'Bash', 'Git'], 'Công nghệ thông tin, DevOps'),
    'security': (['Networking', 'Linux', 'Pentest', 'An ninh mạng', 'Python'], 'Công nghệ thông tin, an ninh mạng'),
    'tech_sales': (['Sales', 'Communication', 'Customer Service', 'Presentation', 'Computer Hardware'], 'Kinh doanh - Bán hàng công nghệ'),
}
RELEVANT = {  # role families a persona should see first (decided before running)
    'android_dev': {'android', 'kotlin', 'mobileswe', 'flutter', 'rn'},
    'ios_dev': {'ios', 'swiftdev', 'mobileswe', 'flutter', 'rn'},
    'react_fe': {'frontend', 'react', 'nextjs', 'fullstack', 'web'},
    'java_be': {'java', 'backend', 'swe', 'fullstack'},
    'data_analyst': {'da', 'daintern', 'productanalyst', 'ds'},
    'ml_student': {'aieng', 'mleng', 'aiintern', 'ds', 'cv', 'nlp'},
    'laptop_tech': {'laptoprepair', 'pcrepair', 'laptopmaint', 'warranty', 'pcdiag', 'mainboard', 'hwintern', 'pcassembly'},
    'phone_tech': {'phonerepair', 'mobilehw', 'diag'},
    'helpdesk': {'helpdesk', 'itsupport', 'techsupport', 'ithw', 'itops'},
    'devops': {'devops', 'cloud', 'sysadmin', 'infra'},
    'security': {'secanalyst', 'seceng', 'soc', 'secintern'},
    'tech_sales': {'techsales', 'laptopsales', 'phonesales', 'presales', 'salesengineer', 'accountexec'},
}

def candidate(persona, level=None):
    raw, text = PERSONAS[persona]
    names, unresolved = [], []
    for r in raw:
        c = canon(r)
        (names if c else unresolved).append(c or r)
    names = list(dict.fromkeys(names))
    sk = [{'name': n} if level is None else {'name': n, 'proficiency': level, 'level_source': 'DECLARED'} for n in names]
    return {'skills': sk, 'experience_months': 0, 'text': text, 'education': ['Công nghệ thông tin']}, names, unresolved

def job_payload(j):
    sk = [{'name': s['skill'], 'requirement': 'REQUIRED', 'min_level': s['min_level']} for s in j['required_skills']]
    sk += [{'name': s['skill'], 'requirement': 'PREFERRED', 'min_level': s['min_level']} for s in j['preferred_skills']]
    return {'skills': sk, 'experience_months': j['experience_min'] * 12, 'field': j['field']}

def ndcg(rel, k=10):
    dcg = sum(1 / math.log2(i + 2) for i, r in enumerate(rel[:k]) if r)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, sum(rel))))
    return dcg / ideal if ideal else 0.0

UMB = adjacent.umbrellas(rels)
def rec_type(res, j, cand_names):
    """PROPOSED classification on top of real OKF output."""
    req = {s['skill'] for s in j['required_skills']}
    miss_req = [m for m in res['missing_skills'] if m in req]
    if res['score'] >= 0.6 and not miss_req:
        return 'DIRECT_MATCH'
    shared = adjacent.domains(cand_names, UMB) & adjacent.domains(miss_req, UMB)
    if res['score'] >= 0.4 or (shared and len(res['matched_skills']) >= adjacent.MIN_MATCHED):
        return 'RELATED_OPPORTUNITY'
    if shared:
        return 'CAREER_TRANSITION'
    return 'NOT_RECOMMENDED'

# ---------------------------------------------------------------- run
out = {'okf_version': VERSION, 'relations': {'0016': n0016, 'total': len(rels)}, 'personas': {}, 'android_case': []}
latencies = []
covered = set()
viol_total = viol_n = 0
for p in PERSONAS:
    cand, names, unresolved = candidate(p)
    rows = []
    for j in jobs:
        t0 = time.perf_counter()
        r = match({'candidate': cand, 'job': job_payload(j), 'relations': rels})
        latencies.append(time.perf_counter() - t0)
        rows.append((r['score'], j, r))
    rows.sort(key=lambda x: (-x[0], x[1]['external_id']))
    top10 = rows[:10]
    covered |= {j['external_id'] for _, j, _ in top10}
    rel = [j['role_family'] in RELEVANT[p] for _, j, _ in rows]
    total_rel = sum(rel)
    for _, j, r in rows[:5]:
        req = {s['skill'] for s in j['required_skills']}
        viol_n += 1; viol_total += any(m in req for m in r['missing_skills'])
    out['personas'][p] = {
        'skills_resolved': names, 'skills_unresolved': unresolved,
        'p_at_5': sum(rel[:5]) / 5, 'r_at_5': sum(rel[:5]) / min(5, total_rel) if total_rel else None,
        'ndcg_at_10': round(ndcg(rel), 3), 'relevant_in_dataset': total_rel,
        'top5': [{'job': j['title'], 'company': j['company_name'], 'family': j['role_family'], 'score': round(s, 3),
                  'type': rec_type(r, j, names)} for s, j, r in rows[:5]],
    }

# Android -> 8 target roles (one representative posting each: JUNIOR if present, else the first)
cand, names, _ = candidate('android_dev')
TARGETS = [('android', 'Android Developer'), ('ios', 'iOS Developer'), ('flutter', 'Flutter Developer'),
           ('rn', 'React Native Developer'), ('mobiletest', 'Mobile App Tester'), ('androidsupport', 'Mobile Technical Support'),
           ('phonerepair', 'Smartphone Repair Technician'), ('laptoprepair', 'Laptop Repair Technician')]
for fam, label in TARGETS:
    pool = [j for j in jobs if j['role_family'] == fam]
    j = next((x for x in pool if x['job_level'] == 'JUNIOR'), pool[0])
    r = match({'candidate': cand, 'job': job_payload(j), 'relations': rels})
    req = {s['skill'] for s in j['required_skills']}
    exact = [f['skill'] for f in r['factors'] if f['type'] == 'skill' and f['path'] == 'direct']
    related = [f"{f['skill']} ← {f['via']} ({f['path']}, credit {f['value']})" for f in r['factors']
               if f['type'] == 'skill' and f['path'] != 'direct']
    miss_req = [m for m in r['missing_skills'] if m in req]
    miss_pref = [m for m in r['missing_skills'] if m not in req]
    shared = sorted(UMB[u][0] for u in adjacent.domains(names, UMB) & adjacent.domains([s for s in req], UMB))
    exp = next(f['label'] for f in r['factors'] if f['type'] == 'experience')
    out['android_case'].append({'target': label, 'posting': f"{j['title']} — {j['company_name']} ({j['external_id']})",
                                'score': r['score'], 'confidence': r['confidence'], 'exact': exact, 'related': related,
                                'missing_required': miss_req, 'missing_preferred': miss_pref, 'shared_domains': shared,
                                'experience': exp, 'type': rec_type(r, j, names)})

lat = sorted(latencies)
summary = {
    'coverage_top10': len(covered) / len(jobs),
    'required_skill_violation_rate_top5': viol_total / viol_n,
    'mean_p_at_5': sum(v['p_at_5'] for v in out['personas'].values()) / len(PERSONAS),
    'mean_ndcg_at_10': sum(v['ndcg_at_10'] for v in out['personas'].values()) / len(PERSONAS),
    'false_positive_rate_top5': 1 - sum(v['p_at_5'] for v in out['personas'].values()) / len(PERSONAS),
    'latency_ms_p50': round(lat[len(lat) // 2] * 1000, 3), 'latency_ms_p95': round(lat[int(len(lat) * 0.95)] * 1000, 3),
    'calls': len(lat),
}
out['summary'] = summary

# unit-like checks the prompt asked for (on the real dictionary / engine)
tests = []
def t(name, ok, detail=''):
    tests.append({'case': name, 'pass': bool(ok), 'detail': detail})
t('Alias: JS = JavaScript, TS = TypeScript, ReactJS = React, NodeJS = Node.js, Postgres = PostgreSQL',
  [canon(x) for x in ['JS', 'TS', 'ReactJS', 'NodeJS', 'Postgres']] == ['JavaScript', 'TypeScript', 'React', 'Node.js', 'PostgreSQL'])
t('Tiếng Việt: "Lập trình Android" = Android, "Lập trình ứng dụng di động" = Mobile Development',
  canon('Lập trình Android') == 'Android' and canon('Lập trình ứng dụng di động') == 'Mobile Development')
t('Tiếng Việt: "Sửa chữa laptop" = Laptop Repair, "Sửa chữa điện thoại" = Smartphone Repair',
  canon('Sửa chữa laptop') == 'Laptop Repair' and canon('Sửa chữa điện thoại') == 'Smartphone Repair')
t('Android và iOS không phải alias của nhau', canon('Android') != canon('iOS'))
pt = {p: out['personas'][p] for p in PERSONAS}
a = {c['target']: c for c in out['android_case']}
t('Android → Android Developer là DIRECT_MATCH hoặc điểm cao nhất trong 8 vị trí',
  a['Android Developer']['score'] == max(c['score'] for c in out['android_case']), str(a['Android Developer']['score']))
t('Android → iOS: Swift/Xcode không được tính là đã có', {'Swift', 'Xcode'} <= set(a['iOS Developer']['missing_required']),
  str(a['iOS Developer']['missing_required']))
t('Android → Smartphone Repair: NOT_RECOMMENDED (phần mềm ≠ sửa chữa phần cứng)',
  a['Smartphone Repair Technician']['type'] == 'NOT_RECOMMENDED', a['Smartphone Repair Technician']['type'])
t('Kỹ thuật viên sửa điện thoại không được gợi ý việc lập trình di động trong top 5',
  not any(x['family'] in {'android', 'ios', 'flutter', 'rn', 'kotlin', 'swiftdev', 'mobileswe'} for x in pt['phone_tech']['top5']))
lap = {x['family'] for x in pt['laptop_tech']['top5']}
t('Laptop Repair → nghề phần cứng PC/laptop trong top 5', bool(lap & RELEVANT['laptop_tech']), str(sorted(lap)))
expired = dict(jobs[0]); expired['deadline'] = '2020-01-01T00:00:00Z'
t('Tin hết hạn: dataset không chứa tin có deadline trước ngày đăng',
  all(j['deadline'] > j['published_at'] for j in jobs))
r_empty = match({'candidate': cand, 'job': {'skills': [], 'experience_months': 0, 'field': ''}, 'relations': rels})
t('Tin không có kỹ năng: engine không lỗi, chỉ chấm kinh nghiệm + lĩnh vực', r_empty['score'] <= 0.2, str(r_empty['score']))
unrelated = match({'candidate': candidate('tech_sales')[0], 'job': job_payload(next(j for j in jobs if j['role_family'] == 'firmware')),
                   'relations': rels})
t('Việc không liên quan (Sales → Firmware) điểm thấp < 0.2', unrelated['score'] < 0.2, str(unrelated['score']))
out['tests'] = tests

json.dump(out, open(os.path.join(D, 'matching-eval.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---------------------------------------------------------------- report
L = []
L.append('# MATCHING_EVALUATION_REPORT\n')
L.append(f'Chạy bằng engine thật `backend/ai/okf/engine.py` ({VERSION}) và luật `app/services/adjacent.py` trên 300 tin, '
         f'ontology {len(rels)} quan hệ ({n0016} của 0016 + 0023 + 0026). Sinh bởi `generator/eval300.py`, kết quả thô: `matching-eval.json`.\n')
L.append('**Giới hạn đọc kết quả:** ứng viên là **giả lập**. Nhãn "liên quan" là nhóm nghề mỗi persona nhắm tới, do người viết script đặt '
         'trước khi chạy, **không phải người chấm** → Precision/Recall/NDCG chỉ mang tính tham khảo (self-labelled). Độ trễ là riêng lời gọi engine, '
         'không gồm DB/mạng. Kỹ năng của persona lấy mức "chỉ có trong CV" (level 2, độ tin cậy 0.4) như CV thật chưa làm bài đánh giá.\n')
L.append('## Tổng hợp\n')
L.append('| Chỉ số | Giá trị |\n|---|---|')
L.append(f"| Precision@5 trung bình (self-labelled) | {summary['mean_p_at_5']:.2f} |")
L.append(f"| NDCG@10 trung bình (self-labelled) | {summary['mean_ndcg_at_10']:.2f} |")
L.append(f"| Tỉ lệ tin ngoài nhóm trong top 5 (false positive, self-labelled) | {summary['false_positive_rate_top5']:.2f} |")
L.append(f"| Recommendation coverage (tin xuất hiện trong top 10 của ít nhất 1 persona) | {summary['coverage_top10']:.0%} |")
L.append(f"| Required Skill Violation Rate (top 5 có thiếu ≥ 1 kỹ năng bắt buộc) | {summary['required_skill_violation_rate_top5']:.0%} |")
L.append(f"| Độ trễ engine p50 / p95 ({summary['calls']} lời gọi) | {summary['latency_ms_p50']} ms / {summary['latency_ms_p95']} ms |\n")
L.append('## Theo persona\n')
L.append('| Persona | P@5 | R@5 | NDCG@10 | Top 5 (nhóm nghề, điểm, loại đề xuất) | Kỹ năng không nhận diện được |\n|---|---|---|---|---|---|')
for p, v in out['personas'].items():
    top = '<br>'.join(f"{x['job']} — {x['company']} ({x['family']}, {x['score']:.2f}, {x['type']})" for x in v['top5'])
    L.append(f"| {p} | {v['p_at_5']:.2f} | {v['r_at_5'] if v['r_at_5'] is None else f'{v['r_at_5']:.2f}'} | {v['ndcg_at_10']:.2f} | {top} | {', '.join(v['skills_unresolved']) or '—'} |")
L.append('\n## Ca Android → 8 vị trí (engine thật, loại đề xuất theo luật PROPOSED)\n')
L.append('Hồ sơ: ' + ', '.join(PERSONAS['android_dev'][0]) + ' → chuẩn hóa thành: ' + ', '.join(out['personas']['android_dev']['skills_resolved']) + '.\n')
L.append('| Vị trí | Tin đại diện | Điểm OKF | Khớp trực tiếp | Liên quan / chuyển đổi (qua ontology) | Thiếu bắt buộc | Thiếu ưu tiên | Lĩnh vực chung | Kinh nghiệm | Loại |\n|---|---|---|---|---|---|---|---|---|---|')
for c in out['android_case']:
    L.append(f"| {c['target']} | {c['posting']} | {c['score']:.3f} | {', '.join(c['exact']) or '—'} | {'<br>'.join(c['related']) or '—'} | "
             f"{', '.join(c['missing_required']) or '—'} | {', '.join(c['missing_preferred']) or '—'} | {', '.join(c['shared_domains']) or '—'} | {c['experience']} | {c['type']} |")
L.append('\n## Test case\n')
L.append('| Ca kiểm thử | Kết quả | Chi tiết |\n|---|---|---|')
for x in tests:
    L.append(f"| {x['case']} | {'ĐẠT' if x['pass'] else '**KHÔNG ĐẠT**'} | {x['detail']} |")
L.append('\nCác ca "Duplicate Import", "Invalid JSON", "Invalid Foreign Key", "Missing Company Logo" được kiểm ở `validate300.py` '
         '(DATASET_VALIDATION_REPORT.md) và ở migration 0026 (bỏ qua tin trùng theo công ty + tiêu đề, dừng nếu thiếu công ty hoặc kỹ năng).\n')
open(os.path.join(D, 'MATCHING_EVALUATION_REPORT.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print(json.dumps(summary, indent=1))
for x in tests:
    print(('PASS ' if x['pass'] else 'FAIL ') + x['case'] + ('' if x['pass'] else '  ' + x['detail']))
