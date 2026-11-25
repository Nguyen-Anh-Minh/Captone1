"""Builds docs/demo-data/*.json and backend/core/src/migrations/0023-demo-tech-jobs.ts from spec_*.py.
Usage (from the repo root): python3 docs/demo-data/generator/gen.py .
One source, two outputs: edit spec_*.py, never the generated files. Do not regenerate 0023 after it has run
(migrations that ran are frozen): add a new migration instead."""
import json, os, re, sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(__file__))
from spec_companies import COMPANIES, DEMO_NOTE, LOGOS
from spec_skills import NEW_SKILLS, EXISTING_GROUPS, RELATIONS
from spec_jobs import JOBS

ROOT = sys.argv[1]
DOCS = f'{ROOT}/docs/demo-data'
os.makedirs(DOCS, exist_ok=True)
BASE = datetime(2026, 11, 25, 1, 0, tzinfo=timezone.utc)
LEVEL_LABEL = {'INTERNSHIP': 'Thực tập sinh', 'FRESHER': 'Fresher', 'JUNIOR': 'Junior', 'MIDDLE': 'Middle',
               'SENIOR': 'Senior', 'PART_TIME': 'Bán thời gian'}
co_by_key = {c['key']: c for c in COMPANIES}
known = {n for n, *_ in NEW_SKILLS} | set(EXISTING_GROUPS)
group = {n: g for n, _, g, _ in NEW_SKILLS} | EXISTING_GROUPS

# ---------- checks
assert len(JOBS) == 30, len(JOBS)
for j in JOBS:
    for line in [j['summary'], *j['resp'], *j['req'], *j['pref'], *j['benefits']]:
        assert ';' not in line and not re.match(r'^[-*\d.)\s]', line), (j['title'], line)
    for s, _, lvl in j['skills']:
        assert s in known, (j['title'], s)
        assert 1 <= lvl <= 5
    assert j['salary'] is None or j['salary'][0] <= j['salary'][1]
for a, b, rel, w in RELATIONS:
    assert a in known and b in known, (a, b)
aliases = [a for *_, al in NEW_SKILLS for a in al]
assert len(aliases) == len(set(aliases))

def iso(d): return d.strftime('%Y-%m-%dT%H:%M:%SZ')

def texts(j, c):
    desc = '\n'.join([j['summary'], *[f'- {r}' for r in j['resp']], f"Thời gian làm việc: {j['time']}",
                      f"Số lượng tuyển: {j['vacancy']} người", f"Địa điểm làm việc: {c['address']}",
                      DEMO_NOTE.format(name=c['name'])])
    req = '\n'.join([*[f'- {r}' for r in j['req']], f"Kinh nghiệm: {j['exp_text']}", f"Bằng cấp: {j['edu']}",
                     *[f'- Ưu tiên: {p}' for p in j['pref']]])
    ben = '\n'.join(f'- {b}' for b in j['benefits'])
    return desc, req, ben

# ---------- JSON (prompt format)
jobs_json, job_skills_json = [], []
for i, j in enumerate(JOBS, 1):
    c = co_by_key[j['co']]
    created = BASE - timedelta(days=(i * 5) % 14, hours=i)
    deadline = created + timedelta(days=30 + (i % 4) * 10)
    desc, req, ben = texts(j, c)
    names = [s for s, *_ in j['skills']]
    jid = f'job-{i:03d}'
    jobs_json.append({
        'id': jid, 'job_title': j['title'], 'company_name': c['name'],
        'company_logo': LOGOS.get(c['key'], 'replace_with_official_logo_manually'), 'company_size': c['size'],
        'company_industry': c['industry'], 'company_description': c['description'], 'company_address': c['address'],
        'location': c['city'], 'job_level': LEVEL_LABEL[j['level']], 'job_level_code': j['level'],
        'employment_type': j['emp'],
        'salary_min': j['salary'][0] if j['salary'] else None, 'salary_max': j['salary'][1] if j['salary'] else None,
        'salary_currency': 'VND', 'experience_required': j['exp_text'], 'experience_months': j['exp'],
        'education_required': j['edu'], 'vacancy': j['vacancy'], 'working_time': j['time'], 'deadline': iso(deadline),
        'category': j['cat'], 'subcategory': j['sub'], 'field': j['field'], 'job_summary': j['summary'],
        'job_description': desc, 'responsibilities': j['resp'], 'requirements': j['req'],
        'preferred_qualifications': j['pref'], 'benefits': j['benefits'], 'keywords': j['keywords'],
        'tech_stack': j['stack'], 'domain_tags': j['tags'], 'normalized_skills': names,
        'related_skills': j['related'], 'language': 'vi',
        'source_note': DEMO_NOTE.format(name=c['name']), 'created_at': iso(created), 'updated_at': iso(created),
        'status': 'active',
    })
    for s, r, lvl in j['skills']:
        job_skills_json.append({'job_id': jid, 'skill': s, 'requirement': r, 'min_proficiency': lvl})

companies_json = [{'key': c['key'], 'name': c['name'], 'legal_name': c['legal'], 'industry': c['industry'],
                   'size_range': c['size'], 'location': c['address'], 'city': c['city'], 'website': c['website'],
                   'logo_url': LOGOS.get(c['key']), 'logo_note': 'official logo, migration 0024' if c['key'] in LOGOS else 'replace_with_official_logo_manually',
                   'description': c['description'], 'owner_email': c['owner'], 'verification_status': 'VERIFIED',
                   'sources': c['sources']} for c in COMPANIES]
skills_json = ([{'canonical_name': n, 'category': cat, 'group': g, 'aliases': al, 'is_new': True}
                for n, cat, g, al in NEW_SKILLS] +
               [{'canonical_name': n, 'group': g, 'is_new': False} for n, g in sorted(EXISTING_GROUPS.items())])
relations_json = [{'skill': a, 'related_skill': b, 'relation': r, 'weight': w} for a, b, r, w in RELATIONS]

def dump(name, data):
    with open(f'{DOCS}/{name}', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
dump('jobs.json', jobs_json); dump('companies.json', companies_json); dump('skills.json', skills_json)
dump('job_skills.json', job_skills_json); dump('skill_relations.json', relations_json)

# ---------- migration 0023 (data embedded, generated)
ts_companies = [{'owner': c['owner'], 'ownerName': c['owner_name'], 'name': c['name'], 'industry': c['industry'],
                 'size': c['size'], 'location': c['address'], 'website': c['website'], 'description': c['description']
                 + ' ' + 'Tin tuyển dụng của công ty trên SS-CIP là dữ liệu demo của đồ án.'} for c in COMPANIES]
ts_jobs = []
for i, j in enumerate(JOBS):
    c = co_by_key[j['co']]
    desc, req, ben = texts(j, c)
    ts_jobs.append({'company': [x['key'] for x in COMPANIES].index(j['co']), 'title': j['title'], 'type': j['level'],
                    'field': j['field'], 'location': c['city'], 'salary': list(j['salary']) if j['salary'] else None,
                    'experienceMonths': j['exp'], 'description': desc, 'requirements': req, 'benefits': ben,
                    'skills': [list(s) for s in j['skills']]})
js = lambda x: json.dumps(x, ensure_ascii=False, indent=2)
ts = f"""import * as bcrypt from 'bcryptjs';
import {{ randomUUID }} from 'crypto';
import {{ MigrationInterface, QueryRunner }} from 'typeorm';
import {{ contentHash }} from '../modules/jobs/domain/job-rules';

/**
 * Demo tech job board (docs/demo-data): 30 postings in IT, laptop/PC and mobile, 9 companies, 23 new dictionary
 * skills with aliases and {len(RELATIONS)} ontology relations so OKF links Android ↔ iOS ↔ Flutter through
 * "Mobile Development". Development only — skipped when NODE_ENV=production.
 * The companies are real (public facts, sources in docs/demo-data/companies.json); the postings are demo content,
 * each says so in its description. No logos are stored (logo_url NULL): add official logos by hand if needed.
 * GENERATED by docs/demo-data/generator/gen.py from spec_*.py. HR accounts: <owner email> / Business@12345.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];
type Req = 'REQUIRED' | 'PREFERRED';
interface DemoCompany {{ owner: string; ownerName: string; name: string; industry: string; size: string; location: string;
  website: string; description: string }}
interface DemoJob {{ company: number; title: string; type: string; field: string; location: string;
  salary: number[] | null; experienceMonths: number; description: string; requirements: string; benefits: string;
  skills: [string, Req, number][] }}

const BUSINESS_PASSWORD = 'Business@12345';
const DAY_MS = 86_400_000;
const SKILLS: [name: string, category: string, aliases: string[]][] = {js([[n, cat, al] for n, cat, _, al in NEW_SKILLS])};
const RELATIONS: Rel[] = {js([list(r) for r in RELATIONS])};
const COMPANIES: DemoCompany[] = {js(ts_companies)};
const JOBS: DemoJob[] = {js(ts_jobs)};

const marks = (n: number) => Array(n).fill('?').join(', ');
const OWNERS = COMPANIES.map((c) => c.owner);

export class DemoTechJobs1794000000023 implements MigrationInterface {{
  name = 'DemoTechJobs1794000000023';

  async up(q: QueryRunner): Promise<void> {{
    // Dictionary + ontology are reference data: added in every environment, like 0009 / 0016.
    await q.query(`INSERT IGNORE INTO skills (canonical_name, category) VALUES ${{SKILLS.map(() => '(?, ?)').join(', ')}}`,
      SKILLS.flatMap(([name, category]) => [name, category]));
    for (const [name, , aliases] of SKILLS) {{
      for (const alias of aliases) {{
        await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias) SELECT id, ? FROM skills WHERE canonical_name = ?`, [alias, name]);
      }}
    }}
    for (const [a, b, relation, weight] of RELATIONS) {{
      await q.query(
        `INSERT IGNORE INTO skill_relations (skill_id, related_skill_id, relation, weight)
         SELECT x.id, y.id, ?, ? FROM skills x JOIN skills y ON y.canonical_name = ? WHERE x.canonical_name = ?`,
        [relation, weight, b, a],
      );
    }}
    if (process.env.NODE_ENV === 'production') return;

    const rows: {{ id: number; name: string }}[] = await q.query(`SELECT id, canonical_name AS name FROM skills`);
    const skillIds = new Map(rows.map((r) => [r.name, Number(r.id)]));
    const hash = await bcrypt.hash(BUSINESS_PASSWORD, 10);
    const companyIds: string[] = [];
    for (const c of COMPANIES) {{
      const ownerId = randomUUID();
      const companyId = randomUUID();
      companyIds.push(companyId);
      await q.query(
        `INSERT INTO users (id, email, password_hash, role_id, full_name, status, email_verified_at)
         VALUES (?, ?, ?, 2, ?, 'ACTIVE', UTC_TIMESTAMP(3))`, [ownerId, c.owner, hash, c.ownerName]);
      await q.query(
        `INSERT INTO companies (id, owner_user_id, name, industry, size_range, location, website, description, logo_url,
           verification_status, verified_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'VERIFIED', UTC_TIMESTAMP(3))`,
        [companyId, ownerId, c.name, c.industry, c.size, c.location, c.website, c.description]);
    }}
    const now = Date.now();
    for (const [i, j] of JOBS.entries()) {{
      const jobId = randomUUID();
      const skills = j.skills.map(([name, requirement, min]) => {{
        const skillId = skillIds.get(name);
        if (!skillId) throw new Error(`0023: skill "${{name}}" is missing from the dictionary`);
        return {{ skillId, requirement, min }};
      }});
      const content = {{ title: j.title, description: j.description, requirements: j.requirements,
        experienceMonths: j.experienceMonths, skills }};
      const publishedAt = new Date(now - (((i + 1) * 5) % 14) * DAY_MS - (i + 1) * 3_600_000);
      await q.query(
        `INSERT INTO job_postings (id, company_id, title, job_type, field, location, is_remote, salary_min, salary_max,
           description, requirements, benefits, experience_months, status, content_hash, published_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, FALSE, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?, ?)`,
        [jobId, companyIds[j.company], j.title, j.type, j.field, j.location, j.salary?.[0] ?? null, j.salary?.[1] ?? null,
          j.description, j.requirements, j.benefits, j.experienceMonths, contentHash(content), publishedAt,
          new Date(publishedAt.getTime() + (30 + ((i + 1) % 4) * 10) * DAY_MS)]);
      for (const s of skills) {{
        await q.query(`INSERT INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, ?)`,
          [jobId, s.skillId, s.requirement, s.min]);
      }}
    }}
  }}

  async down(q: QueryRunner): Promise<void> {{
    const users = `SELECT id FROM users WHERE email IN (${{marks(OWNERS.length)}})`;
    const jobs = `SELECT id FROM job_postings WHERE company_id IN (SELECT id FROM companies WHERE owner_user_id IN (${{users}}))`;
    // Rows pointing at these jobs without ON DELETE CASCADE, then the owners (cascade: companies, jobs, job_skills).
    await q.query(`DELETE FROM applications WHERE job_id IN (${{jobs}})`, OWNERS);
    await q.query(`DELETE FROM mock_interview_sessions WHERE job_id IN (${{jobs}})`, OWNERS);
    await q.query(`DELETE FROM company_reviews WHERE company_id IN (SELECT id FROM companies WHERE owner_user_id IN (${{users}}))`, OWNERS);
    await q.query(`DELETE FROM application_status_history WHERE changed_by IN (${{users}})`, OWNERS);
    await q.query(`DELETE FROM users WHERE email IN (${{marks(OWNERS.length)}})`, OWNERS);
    for (const [a, b, relation] of RELATIONS) {{
      await q.query(
        `DELETE r FROM skill_relations r JOIN skills x ON x.id = r.skill_id JOIN skills y ON y.id = r.related_skill_id
         WHERE x.canonical_name = ? AND y.canonical_name = ? AND r.relation = ? AND r.source = 'SEED'`, [a, b, relation]);
    }}
    const aliases = SKILLS.flatMap(([, , al]) => al);
    await q.query(`DELETE FROM skill_aliases WHERE alias IN (${{marks(aliases.length)}})`, aliases);
    const names = SKILLS.map(([name]) => name);
    await q.query(
      `DELETE FROM skills WHERE canonical_name IN (${{marks(names.length)}})
         AND id NOT IN (SELECT skill_id FROM student_skills)
         AND id NOT IN (SELECT skill_id FROM cv_skills)
         AND id NOT IN (SELECT skill_id FROM job_skills)
         AND id NOT IN (SELECT skill_id FROM skill_roadmap_items)
         AND id NOT IN (SELECT skill_id FROM skill_trends)
         AND id NOT IN (SELECT skill_id FROM skill_rubrics)
         AND id NOT IN (SELECT skill_id FROM skill_assessment_attempts)
         AND id NOT IN (SELECT skill_id FROM learning_progress)
         AND id NOT IN (SELECT skill_id FROM skill_learning_plans)
         AND id NOT IN (SELECT related_skill_id FROM skill_relations)
         AND id NOT IN (SELECT skill_id FROM skill_relations)`, names);
  }}
}}
"""
with open(f'{ROOT}/backend/core/src/migrations/0023-demo-tech-jobs.ts', 'w', encoding='utf-8') as f:
    f.write(ts)
print('ok', len(jobs_json), 'jobs', len(job_skills_json), 'job_skills', len(RELATIONS), 'relations', len(NEW_SKILLS), 'skills')
