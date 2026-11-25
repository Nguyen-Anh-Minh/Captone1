"""Generates migrations 0028 (sector dictionary, ADR-0008) and 0029 (DEMO postings for 9 non-IT sectors), plus
docs/demo-data/sectors/*.json. Run from the repo root:  python3 docs/demo-data/generator/gen_sectors.py
Deterministic (seeded); re-running rewrites the same files."""
import json
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
from spec_sectors import EXISTING_SECTOR, FIELD_SECTORS, GENERIC, IT, NEW_SKILLS, RELATIONS, SECTORS  # noqa: E402
from spec_sector_jobs import COMPANIES, EXPERIENCE, ROLES, SALARY  # noqa: E402

rng = random.Random(20261126)
DEMO_LABEL = 'Dữ liệu mẫu (SYNTHETIC_DEMO): công ty và tin tuyển dụng giả lập để minh họa nền tảng, không phải tin thật.'
APPLY = 'Cách ứng tuyển: nộp CV trực tiếp trên Smart Career.'


def title_for(base, level):
    return {'INTERNSHIP': f'Thực tập sinh {base}', 'PART_TIME': f'{base} (bán thời gian)', 'FRESHER': f'{base} (Fresher)',
            'JUNIOR': base, 'MIDDLE': f'{base} (2+ năm kinh nghiệm)', 'SENIOR': f'{base} cấp cao'}[level]


def bump(level, lv):
    return min(5, lv + (1 if level in ('MIDDLE', 'SENIOR') else 0))


def text_ok(s):
    # The web splits job text on newline, "•" and ";" and strips leading digits: keep the text compatible.
    assert ';' not in s and '•' not in s, s
    for line in s.split('\n'):
        assert not line.lstrip('- ').strip()[:1].isdigit(), line


company_by_key = {c[0]: c for c in COMPANIES}
jobs = []
for ri, role in enumerate(ROLES):
    for li, level in enumerate(role['levels']):
        key = role['companies'][li % len(role['companies'])]
        ck, cname, csector, city, _size, _desc = company_by_key[key]
        smin, smax = SALARY[level]
        step = 500_000
        smin = smin + step * rng.randint(0, 2)
        smax = max(smin + 2_000_000, smax - step * rng.randint(0, 2))
        title = title_for(role['title'], level)
        description = '\n'.join([role['summary'], *[f'- {d}' for d in role['duties']], f'Địa điểm làm việc: {city}',
                                 APPLY, DEMO_LABEL])
        req_skills = [(s, 'REQUIRED', bump(level, lv)) for s, lv in role['required']]
        pref_skills = [(s, 'PREFERRED', bump(level, lv)) for s, lv in role['preferred']]
        requirements = '\n'.join([*[f'- {r}' for r in role['reqs']],
                                  *[f'- Kỹ năng: {s}' for s, _, _ in req_skills],
                                  *[f'- Ưu tiên: {s}' for s, _, _ in pref_skills]])
        benefits = '\n'.join(['- Lương tháng 13 và thưởng theo kết quả', '- Đóng bảo hiểm đầy đủ theo luật',
                              '- Được đào tạo khi mới vào làm', DEMO_LABEL])
        for t in (description, requirements, benefits):
            text_ok(t)
        jobs.append({'ref': f'S{len(jobs) + 1:03d}', 'company': cname, 'title': title, 'type': level, 'field': role['sector'],
                     'location': city, 'remote': False, 'salary': [smin, smax], 'experienceMonths': EXPERIENCE[level],
                     'description': description, 'requirements': requirements, 'benefits': benefits,
                     'deadlineDays': 30 + rng.randint(0, 30), 'ageDays': rng.randint(0, 20),
                     'skills': [list(x) for x in req_skills + pref_skills]})

# ---- consistency checks
names = {n for n, *_ in NEW_SKILLS}
existing_named = set(GENERIC) | {n for ns in EXISTING_SECTOR.values() for n in ns}
known = names | existing_named | {'Data Analysis', 'Power BI'}
for j in jobs:
    for s, _, _ in j['skills']:
        assert s in known, (j['title'], s)
pairs = [(c['company'], c['title']) for c in jobs]
assert len(pairs) == len(set(pairs)), 'duplicate (company, title)'
for a, b, rel, w in RELATIONS:
    assert a in known and b in known or a in ('English',) or b in ('English',), (a, b)
    assert rel in ('IMPLIES', 'SIMILAR', 'PREREQUISITE') and 0 < w <= 1
aliases = [a for *_, al in NEW_SKILLS for a in al]
assert len(aliases) == len(set(a.lower() for a in aliases)), 'duplicate alias'
for f, s in FIELD_SECTORS.items():
    assert s in SECTORS and len(f) <= 120

js = lambda x: json.dumps(x, ensure_ascii=False, indent=1)
generic_names = GENERIC + [n for n, _c, s, _a in NEW_SKILLS if s is None]
existing_sector_rows = [[s, n] for s, ns in EXISTING_SECTOR.items() for n in ns]
skills_ts = [[n, c, s, a] for n, c, s, a in NEW_SKILLS]

OPEN_JOBS_V2 = ("SELECT id, title, field, description, requirements, experience_months, content_hash, published_at\n"
                "                        FROM job_postings WHERE status = 'PUBLISHED'")

m28 = f"""import {{ MigrationInterface, QueryRunner }} from 'typeorm';

/**
 * ADR-0008 — the platform serves every sector, not only IT.
 * - skills.sector: the sector a skill belongs to (NULL = useful in every sector, e.g. soft skills, office tools; such a
 *   skill never decides which sector a CV belongs to). Existing skills are IT unless listed below.
 * - job_field_sectors: which sector group a job field belongs to ("Phần cứng - Thiết bị CNTT" -> Công nghệ thông tin).
 *   A field that is not listed is its own sector (employers may type any field).
 * - {len(NEW_SKILLS)} dictionary skills for 9 non-IT sectors, their aliases and {len(RELATIONS)} ontology relations.
 * - AI read contract v3 (ADR-0003): v_ai_skills and v_ai_open_jobs expose the sector.
 * Dictionary rows are added in every environment (like 0009/0016). GENERATED by docs/demo-data/generator/gen_sectors.py.
 */
type Rel = [string, string, 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE', number];

export const SECTORS: string[] = {js(SECTORS)};
const IT_SECTOR = {json.dumps(IT, ensure_ascii=False)};
const FIELD_SECTORS: [field: string, sector: string][] = {js([[f, s] for f, s in FIELD_SECTORS.items()])};
const GENERIC: string[] = {js(generic_names)};
const EXISTING_SECTOR: [sector: string, skill: string][] = {js(existing_sector_rows)};
const SKILLS: [name: string, category: string, sector: string | null, aliases: string[]][] = {js(skills_ts)};
const RELATIONS: Rel[] = {js([list(r) for r in RELATIONS])};

const OPEN_JOBS_V2 = `{OPEN_JOBS_V2}`;
const OPEN_JOBS_V3 = `SELECT j.id, j.title, j.field, COALESCE(fs.sector, j.field) AS sector, j.description, j.requirements,
                        j.experience_months, j.content_hash, j.published_at
                        FROM job_postings j LEFT JOIN job_field_sectors fs ON fs.field = j.field
                       WHERE j.status = 'PUBLISHED'`;
const marks = (n: number) => Array(n).fill('?').join(', ');

export class MultiSector1794000000028 implements MigrationInterface {{
  name = 'MultiSector1794000000028';

  async up(q: QueryRunner): Promise<void> {{
    await q.query(`ALTER TABLE skills ADD COLUMN sector VARCHAR(64) NULL`);
    await q.query(`CREATE INDEX idx_skills_sector ON skills (sector)`);
    await q.query(`CREATE TABLE job_field_sectors (
      field VARCHAR(120) NOT NULL PRIMARY KEY,
      sector VARCHAR(64) NOT NULL
    )`);
    for (const [field, sector] of FIELD_SECTORS) {{
      await q.query(`INSERT IGNORE INTO job_field_sectors (field, sector) VALUES (?, ?)`, [field, sector]);
    }}
    // Existing skills: IT, except the generic ones and those of other sectors.
    const others = [...GENERIC, ...EXISTING_SECTOR.map(([, name]) => name)];
    await q.query(`UPDATE skills SET sector = ? WHERE canonical_name NOT IN (${{marks(others.length)}})`, [IT_SECTOR, ...others]);
    for (const [sector, name] of EXISTING_SECTOR) {{
      await q.query(`UPDATE skills SET sector = ? WHERE canonical_name = ?`, [sector, name]);
    }}
    for (const [name, category, sector, aliases] of SKILLS) {{
      await q.query(`INSERT IGNORE INTO skills (canonical_name, category, sector) VALUES (?, ?, ?)`, [name, category, sector]);
      await q.query(`UPDATE skills SET sector = ? WHERE canonical_name = ?`, [sector, name]);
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
    await q.query(`CREATE OR REPLACE VIEW v_ai_skills AS SELECT id, canonical_name, is_active, sector FROM skills`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${{OPEN_JOBS_V3}}`);
  }}

  async down(q: QueryRunner): Promise<void> {{
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${{OPEN_JOBS_V2}}`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_skills AS SELECT id, canonical_name, is_active FROM skills`);
    for (const [a, b, relation] of RELATIONS) {{
      await q.query(
        `DELETE r FROM skill_relations r JOIN skills x ON x.id = r.skill_id JOIN skills y ON y.id = r.related_skill_id
         WHERE x.canonical_name = ? AND y.canonical_name = ? AND r.relation = ? AND r.source = 'SEED'`, [a, b, relation]);
    }}
    const aliases = SKILLS.flatMap(([, , , al]) => al);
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
    await q.query(`DROP TABLE IF EXISTS job_field_sectors`);
    await q.query(`DROP INDEX idx_skills_sector ON skills`);
    await q.query(`ALTER TABLE skills DROP COLUMN sector`);
  }}
}}
"""

owners = {c[0]: f'hr.{c[0]}@demo.sscip.local' for c in COMPANIES}
ts_companies = [{'owner': owners[k], 'name': n, 'industry': s, 'location': city, 'size': size, 'description': d}
                for k, n, s, city, size, d in COMPANIES]
m29 = f"""import * as bcrypt from 'bcryptjs';
import {{ randomUUID }} from 'crypto';
import {{ MigrationInterface, QueryRunner }} from 'typeorm';
import {{ contentHash }} from '../modules/jobs/domain/job-rules';

/**
 * ADR-0008 DEMO board for the 9 non-IT sectors: {len(COMPANIES)} FICTIONAL companies (named "(Demo)", status PENDING) and
 * {len(jobs)} postings that all say they are sample data. Skills come from the dictionary of 0028.
 * Idempotent: companies by owner email, postings by (company, title). Not run in production.
 * GENERATED by docs/demo-data/generator/gen_sectors.py. HR accounts: <owner email> / Business@12345.
 */
type Req = 'REQUIRED' | 'PREFERRED';
interface DemoCompany {{ owner: string; name: string; industry: string; location: string; size: string; description: string }}
interface DemoJob {{ ref: string; company: string; title: string; type: string; field: string; location: string; remote: boolean;
  salary: number[]; experienceMonths: number; description: string; requirements: string; benefits: string;
  deadlineDays: number; ageDays: number; skills: [string, Req, number][] }}

const BUSINESS_PASSWORD = 'Business@12345';
const DAY_MS = 86_400_000;
const COMPANIES: DemoCompany[] = {js(ts_companies)};
const JOBS: DemoJob[] = {js(jobs)};
const OWNERS = COMPANIES.map((c) => c.owner);
const marks = (n: number) => Array(n).fill('?').join(', ');

export class DemoJobsSectors1794000000029 implements MigrationInterface {{
  name = 'DemoJobsSectors1794000000029';

  async up(q: QueryRunner): Promise<void> {{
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
         VALUES (?, ?, ?, 2, ?, 'ACTIVE', UTC_TIMESTAMP(3))`, [ownerId, c.owner, hash, `Tuyển dụng ${{c.name}}`]);
      await q.query(
        `INSERT INTO companies (id, owner_user_id, name, industry, size_range, location, website, description, logo_url,
           verification_status)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, 'PENDING')`,
        [randomUUID(), ownerId, c.name, c.industry, c.size, c.location, c.description]);
    }}
    const companyRows: {{ id: string; name: string }}[] = await q.query(`SELECT id, name FROM companies`);
    const companyIds = new Map(companyRows.map((r) => [r.name, r.id]));
    const now = Date.now();
    for (const j of JOBS) {{
      const companyId = companyIds.get(j.company);
      if (!companyId) throw new Error(`0029: company "${{j.company}}" not found (${{j.ref}})`);
      const [dup] = await q.query(`SELECT id FROM job_postings WHERE company_id = ? AND title = ?`, [companyId, j.title]);
      if (dup) continue;
      const skills = j.skills.map(([name, requirement, min]) => {{
        const skillId = skillIds.get(name);
        if (!skillId) throw new Error(`0029: skill "${{name}}" is missing from the dictionary (${{j.ref}})`);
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

  /** Removes exactly this batch: postings by (company, title), then the owners (cascade: their companies). */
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
  }}
}}
"""

mig = os.path.join(ROOT, 'backend/core/src/migrations')
open(os.path.join(mig, '0028-multi-sector.ts'), 'w', encoding='utf-8').write(m28)
open(os.path.join(mig, '0029-demo-jobs-sectors.ts'), 'w', encoding='utf-8').write(m29)
out = os.path.join(ROOT, 'docs/demo-data/sectors')
os.makedirs(out, exist_ok=True)
json.dump({'sectors': SECTORS, 'field_sectors': FIELD_SECTORS, 'generic': generic_names,
           'existing_sector': EXISTING_SECTOR, 'skills': [{'name': n, 'category': c, 'sector': s, 'aliases': a}
                                                           for n, c, s, a in NEW_SKILLS],
           'relations': [{'from': a, 'to': b, 'relation': r, 'weight': w} for a, b, r, w in RELATIONS]},
          open(os.path.join(out, 'skills.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
json.dump(ts_companies, open(os.path.join(out, 'companies.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
json.dump(jobs, open(os.path.join(out, 'jobs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
from collections import Counter  # noqa: E402
print('ok', len(NEW_SKILLS), 'skills,', len(RELATIONS), 'relations,', len(COMPANIES), 'companies,', len(jobs), 'jobs')
print(dict(Counter(j['field'] for j in jobs)))
print(dict(Counter(j['type'] for j in jobs)))
