"""Re-runs the README §4 examples with the real OKF engine. Usage (repo root): python3 docs/demo-data/generator/run_okf_examples.py ."""
import json, re, sys
ROOT = sys.argv[1]
sys.path.insert(0, f'{ROOT}/backend/ai'); sys.path.insert(0, f'{ROOT}/docs/demo-data/generator')
from okf.engine import match
from spec_skills import RELATIONS as NEW
from spec_jobs import JOBS
src = open(f'{ROOT}/backend/core/src/migrations/0016-skill-ontology.ts', encoding='utf-8').read()
rels = []
for kind, body in re.findall(r"\.\.\.(IMPLIES|SIMILAR|PREREQ)\(\[(.*?)\]\),", src, re.S):
    for m in re.finditer(r"\['([^']+)', '([^']+)'(?:, ([\d.]+))?\]", body):
        a, b, w = m.group(1), m.group(2), m.group(3)
        k = {'IMPLIES': 'IMPLIES', 'SIMILAR': 'SIMILAR', 'PREREQ': 'PREREQUISITE'}[kind]
        rels.append({'from': a, 'to': b, 'relation': k, 'weight': float(w) if w else (0.8 if k == 'IMPLIES' else 0.3)})
base = len(rels)
rels += [{'from': a, 'to': b, 'relation': r, 'weight': w} for a, b, r, w in NEW]
USER = ['Android', 'Kotlin', 'Java', 'Mobile Development', 'Firebase', 'REST API', 'Git', 'Mobile UI', 'Debugging', 'JSON', 'Teamwork']
def cand(level=None, src=None):
    sk = [{'name': n} if level is None else {'name': n, 'proficiency': level, 'level_source': src} for n in USER]
    return {'skills': sk, 'experience_months': 0, 'text': 'Sinh viên năm 4 ngành Công nghệ thông tin, lập trình Android', 'education': ['Công nghệ thông tin']}
def job(j):
    return {'skills': [{'name': n, 'requirement': r, 'min_level': l} for n, r, l in j['skills']], 'experience_months': j['exp'], 'field': j['field']}
by = {j['title']: j for j in JOBS}
targets = ['Android Developer (Kotlin)', 'iOS Developer (Swift)', 'Flutter Developer', 'Mobile App Tester', 'Nhân viên hỗ trợ kỹ thuật thiết bị di động']
prompt_job = {'skills': [{'name': n, 'requirement': 'REQUIRED'} for n in ['iOS', 'Swift', 'Xcode', 'UIKit', 'REST API', 'Git', 'Mobile UI']], 'experience_months': 0, 'field': 'Công nghệ thông tin'}
out = {'relations_total': len(rels), 'relations_0016': base, 'cases': []}
for label, c in [('cv_only', cand()), ('declared_3', cand(3, 'DECLARED'))]:
    for t in targets:
        r = match({'candidate': c, 'job': job(by[t]), 'relations': rels})
        out['cases'].append({'candidate': label, 'job': t, **r})
    r = match({'candidate': c, 'job': prompt_job, 'relations': rels})
    out['cases'].append({'candidate': label, 'job': 'Bài toán: iOS (iOS, Swift, Xcode, Cocoa Touch/UIKit, REST API, Git, Mobile UI — đều bắt buộc)', **r})
# without the new relations: what OKF did before
r = match({'candidate': cand(), 'job': prompt_job, 'relations': rels[:base]})
out['cases'].append({'candidate': 'cv_only', 'job': 'Bài toán iOS — CHỈ ontology 0016 (trước bổ sung)', **r})
json.dump(out, open(f'{ROOT}/docs/demo-data/matching_examples.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for c in out['cases']:
    print(f"{c['candidate']:10} {c['score']:.4f} conf={c['confidence']} | {c['job'][:60]}")
    print('   matched:', c['matched_skills'], ' missing:', c['missing_skills'])
