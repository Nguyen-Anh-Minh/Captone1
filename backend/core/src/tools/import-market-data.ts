/**
 * Import a real public job dataset (OBJ-09/10, migration 0040). Run inside the core container:
 *   node dist/tools/import-market-data.js --mode jobs    --file /tmp/vietjobs.csv --code vietjobs-2025 \
 *        --name "VietJobs (VinUni, 2025)" --license MIT --url https://huggingface.co/datasets/dinhieufam/VietJobs [--limit 5000]
 *   node dist/tools/import-market-data.js --mode signals --file /tmp/topcv.csv  --code topcv-it --name "TopCV IT jobs (Kaggle)" ...
 * mode jobs:    real postings shown on SCIP (job_postings.origin = DATASET, read-only, attributed, no applications).
 * mode signals: dated postings kept only for aggregate skill-demand statistics (market_postings).
 * mode link:    (s43, provenance) store for each posting already imported its 0-based record number in the file
 *               (job_postings.source_row) and a link that opens that record in the source's own viewer
 *               (--row-url with {row}, e.g. https://huggingface.co/datasets/dinhieufam/VietJobs/viewer/default/train?row={row}),
 *               and the SHA-256 of the file in market_datasets.file_sha256. Changes nothing else.
 * mode retag:   re-read the same file and add the dictionary skills that the current reader finds to postings imported
 *               earlier (s41: phrase reader + aliases of migration 0041). Adds job_skills rows only; removes nothing.
 * Idempotent: a posting already imported (same dataset + reference) is skipped. Prints a summary with the share of
 * skills matched to the SCIP dictionary (unmatched ones still count for market statistics under their raw name).
 */
import { readFileSync } from 'fs';
import { createHash, randomUUID } from 'crypto';
import { createConnection, Connection } from 'mysql2/promise';
import { contentHash } from '../modules/jobs/domain/job-rules';
import {
  csvRecords, cleanScraped, fieldFor, jobTypeFrom, monthOf, parseExperienceMonths, parsePostedDate, parseSalary, parseSkillList, skillKey, stableRef, titleSkills,
} from '../modules/market/domain/market-import';
import { DATASET_ALIASES, resolveSkillItem } from '../modules/market/domain/skill-phrases';

type Args = Record<string, string>;
function args(): Args {
  const out: Args = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) out[a[i].slice(2)] = a[i + 1]?.startsWith('--') || a[i + 1] == null ? 'true' : a[++i];
  return out;
}

/** First non-empty value among the given column names (datasets name the same thing differently). */
const pick = (r: Record<string, string>, ...cols: string[]) => {
  for (const c of cols) { const v = r[c]; if (v != null && v !== '' && v.toLowerCase() !== 'nan') return v; }
  return '';
};

async function skillIndex(db: Connection): Promise<Map<string, number>> {
  const idx = new Map<string, number>();
  const [skills] = await db.query('SELECT id, canonical_name FROM skills WHERE is_active = TRUE') as unknown as [{ id: number; canonical_name: string }[]];
  for (const s of skills) idx.set(skillKey(s.canonical_name), s.id);
  const [aliases] = await db.query('SELECT skill_id, alias FROM skill_aliases') as unknown as [{ skill_id: number; alias: string }[]];
  for (const a of aliases) if (!idx.has(skillKey(a.alias))) idx.set(skillKey(a.alias), a.skill_id);
  return idx;
}

/** Lookup for a skills-column item: shared dictionary first, then the importer-only aliases (skill-phrases.ts). */
function cellLookup(idx: Map<string, number>): (phrase: string) => number | undefined {
  const local = new Map<string, number>();
  for (const [skill, aliases] of Object.entries(DATASET_ALIASES)) {
    const id = idx.get(skillKey(skill));
    if (id) for (const a of aliases) if (!idx.has(skillKey(a))) local.set(skillKey(a), id);
  }
  return (phrase) => idx.get(skillKey(phrase)) ?? local.get(skillKey(phrase));
}

type JobSkill = { skillId: number; requirement: 'REQUIRED' | 'PREFERRED' };
type CellStats = { items: number; traits: number; matched: number };

/** Dictionary skills of one row: technical items first (the first 5 REQUIRED), then soft ones (PREFERRED). */
function rowSkills(r: Record<string, string>, lookup: (p: string) => number | undefined, st: CellStats): JobSkill[] {
  const seen = new Set<number>();
  const out: JobSkill[] = [];
  const read = (items: string[], soft: boolean) => {
    for (const item of items) {
      st.items++;
      const { ids, trait } = resolveSkillItem(item, lookup);
      if (trait) { st.traits++; continue; }
      if (ids.length) st.matched++;
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ skillId: id, requirement: !soft && out.length < 5 ? 'REQUIRED' : 'PREFERRED' });
      }
    }
  };
  read(parseSkillList(pick(r, 'technical_skills', 'skills', 'tags')), false);
  read(parseSkillList(pick(r, 'soft_skills')), true);
  return out;
}

const rates = (st: CellStats) => ({
  skillItems: st.items,
  personalTraitItems: st.traits,
  // Same definition as before s41 (matched items / all items), and the same without personal traits.
  skillMatchRate: st.items ? +(st.matched / st.items).toFixed(3) : 0,
  skillMatchRateWithoutTraits: st.items - st.traits ? +(st.matched / (st.items - st.traits)).toFixed(3) : 0,
});

async function dataset(db: Connection, a: Args, kind: 'POSTINGS' | 'SIGNALS'): Promise<number> {
  await db.query(
    `INSERT INTO market_datasets (code, name, kind, source_url, license, note) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name), source_url = VALUES(source_url), license = VALUES(license), note = VALUES(note)`,
    [a.code, a.name ?? a.code, kind, a.url ?? null, a.license ?? null, a.note ?? null]);
  const [[row]] = await db.query('SELECT id FROM market_datasets WHERE code = ?', [a.code]) as unknown as [[{ id: number }]];
  return row.id;
}

async function datasetCompany(db: Connection, name: string): Promise<string> {
  const companyName = `Doanh nghiệp ẩn danh · ${name}`;
  const [found] = await db.query('SELECT id FROM companies WHERE name = ? LIMIT 1', [companyName]) as unknown as [{ id: string }[]];
  if (found.length) return found[0].id;
  const [admins] = await db.query("SELECT id FROM users WHERE role_id = 3 AND status = 'ACTIVE' ORDER BY created_at LIMIT 1") as unknown as [{ id: string }[]];
  if (!admins.length) throw new Error('No active admin account to own the dataset company');
  const id = randomUUID();
  await db.query(
    `INSERT INTO companies (id, owner_user_id, name, industry, description, verification_status, verified_at)
     VALUES (?, ?, ?, 'Dữ liệu công khai', ?, 'VERIFIED', CURRENT_TIMESTAMP(3))`,
    [id, admins[0].id, companyName, `Tin tuyển dụng thật từ bộ dữ liệu công khai ${name}. Bộ dữ liệu không công bố tên doanh nghiệp.`]);
  return id;
}

async function importJobs(db: Connection, a: Args, rows: Iterable<Record<string, string>>) {
  const datasetId = await dataset(db, a, 'POSTINGS');
  const companyId = await datasetCompany(db, a.name ?? a.code);
  const idx = await skillIndex(db);
  const limit = Number(a.limit ?? 5000);
  const perField = Number(a['per-field'] ?? Math.ceil(limit / 6));
  const usd = Number(a['usd-rate'] ?? 25_000);
  const lookup = cellLookup(idx);
  // Caps count what earlier runs imported too, so a re-run fills thin fields instead of adding 350 more everywhere.
  const byField = new Map<string, number>();
  const [prior] = await db.query('SELECT field, COUNT(*) AS n FROM job_postings WHERE source_name = ? GROUP BY field', [a.code]) as unknown as [{ field: string; n: number }[]];
  for (const p of prior) byField.set(p.field, Number(p.n));
  const already = [...byField.values()].reduce((x, y) => x + y, 0);
  const st: CellStats = { items: 0, traits: 0, matched: 0 };
  let read = 0, inserted = 0, skipped = 0, noSkill = 0;
  for (const r of rows) {
    read++;
    if (already + inserted >= limit) break;
    const title = pick(r, 'job_title', 'title');
    const description = pick(r, 'description', 'job_description');
    if (!title || !description) { skipped++; continue; }
    const field = fieldFor(pick(r, 'category', 'industry', 'job_category'), title);
    if ((byField.get(field) ?? 0) >= perField) continue;
    const ref = pick(r, 'job_id', 'id', 'url') || stableRef(title, description);
    const skills = rowSkills(r, lookup, st).map((x) => ({ ...x, minProficiency: null }));
    if (!skills.length) { noSkill++; continue; } // a posting without a single dictionary skill cannot be matched
    const experienceMonths = parseExperienceMonths(pick(r, 'experience_required', 'experience'));
    const sal = r.salary_min || r.salary_max
      ? { min: parseSalary(r.salary_min, usd).min, max: parseSalary(r.salary_max, usd).min }
      : parseSalary(pick(r, 'salary'), usd);
    const requirements = [pick(r, 'requirements_text', 'requirements'), pick(r, 'qualifications') && `Bằng cấp: ${pick(r, 'qualifications')}`,
      pick(r, 'languages_required') && `Ngoại ngữ: ${pick(r, 'languages_required')}`].filter(Boolean).join('\n') || '—';
    const job = { title: title.slice(0, 255), description, requirements, experienceMonths, field, skills };
    const id = randomUUID();
    const [res] = await db.query(
      `INSERT IGNORE INTO job_postings (id, company_id, title, job_type, field, location, is_remote, salary_min, salary_max, description,
         requirements, benefits, experience_months, status, content_hash, published_at, origin, source_name, source_ref, source_url)
       VALUES (?, ?, ?, ?, ?, ?, FALSE, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, CURRENT_TIMESTAMP(3), 'DATASET', ?, ?, ?)`,
      [id, companyId, job.title, jobTypeFrom(title, pick(r, 'level', 'seniority'), experienceMonths), field,
        (pick(r, 'location', 'location_clean', 'city') || 'Việt Nam').slice(0, 120), sal.min, sal.max, description, requirements,
        pick(r, 'benefits') || null, experienceMonths, contentHash(job), a.code, ref.slice(0, 160), pick(r, 'url') || a.url || null]) as unknown as [{ affectedRows: number }];
    if (!res.affectedRows) { skipped++; continue; }
    for (const s of skills) await db.query('INSERT INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, NULL)', [id, s.skillId, s.requirement]);
    byField.set(field, (byField.get(field) ?? 0) + 1);
    inserted++;
    if (inserted % 500 === 0) console.log(`  ${inserted} postings imported`);
  }
  await db.query('UPDATE market_datasets SET row_count = (SELECT COUNT(*) FROM job_postings WHERE source_name = ?) WHERE id = ?', [a.code, datasetId]);
  return { read, alreadyImported: already, inserted, skipped, withoutDictionarySkill: noSkill, ...rates(st), byField: Object.fromEntries(byField) };
}

/** mode retag: add the skills the current reader finds to postings this dataset already put on SCIP. Never removes one. */
async function retagJobs(db: Connection, a: Args, rows: Iterable<Record<string, string>>) {
  const lookup = cellLookup(await skillIndex(db));
  const [jobs] = await db.query(
    `SELECT j.id, j.source_ref AS ref, COUNT(js.skill_id) AS skills, SUM(js.requirement = 'REQUIRED') AS required
     FROM job_postings j LEFT JOIN job_skills js ON js.job_id = j.id
     WHERE j.source_name = ? AND j.origin = 'DATASET' GROUP BY j.id, j.source_ref`, [a.code]) as unknown as [{ id: string; ref: string; skills: number; required: number | null }[]];
  const byRef = new Map(jobs.map((j) => [j.ref, j]));
  const before = jobs.reduce((x, j) => x + Number(j.skills), 0);
  const st: CellStats = { items: 0, traits: 0, matched: 0 };
  let read = 0, found = 0, updated = 0, added = 0;
  for (const r of rows) {
    read++;
    const title = pick(r, 'job_title', 'title');
    const description = pick(r, 'description', 'job_description');
    if (!title || !description) continue;
    const ref = (pick(r, 'job_id', 'id', 'url') || stableRef(title, description)).slice(0, 160);
    const job = byRef.get(ref);
    if (!job) continue;
    byRef.delete(ref); // a duplicated row in the file is read once
    found++;
    let required = Number(job.required ?? 0);
    let n = 0;
    for (const s of rowSkills(r, lookup, st)) {
      const requirement = s.requirement === 'REQUIRED' && required < 5 ? 'REQUIRED' : 'PREFERRED';
      const [res] = await db.query('INSERT IGNORE INTO job_skills (job_id, skill_id, requirement, min_proficiency) VALUES (?, ?, ?, NULL)',
        [job.id, s.skillId, requirement]) as unknown as [{ affectedRows: number }];
      if (res.affectedRows) { n++; if (requirement === 'REQUIRED') required++; }
    }
    if (n) { updated++; added += n; }
    if (found % 1000 === 0) console.log(`  ${found} postings checked`);
  }
  return {
    read, postingsOnScip: jobs.length, postingsFoundInFile: found, postingsUpdated: updated, skillLinksAdded: added,
    meanSkillsPerPosting: { before: jobs.length ? +(before / jobs.length).toFixed(2) : 0, after: jobs.length ? +((before + added) / jobs.length).toFixed(2) : 0 },
    ...rates(st),
  };
}

async function importSignals(db: Connection, a: Args, rows: Iterable<Record<string, string>>) {
  const datasetId = await dataset(db, a, 'SIGNALS');
  const idx = await skillIndex(db);
  const usd = Number(a['usd-rate'] ?? 25_000);
  let read = 0, inserted = 0, skipped = 0, undated = 0, rawSkills = 0, matched = 0, fromTitle = 0, withSkill = 0;
  let first: string | null = null, last: string | null = null;
  for (const r of rows) {
    read++;
    const title = cleanScraped(pick(r, 'title', 'job_title'));
    if (!title) { skipped++; continue; }
    const posted = parsePostedDate(pick(r, 'posted_date', 'posted_at', 'date_posted', 'created_at', 'posted_text'), pick(r, 'scrape_date', 'crawled_at', 'collected_at'))
      ?? (r.posted_hours_ago && pick(r, 'scrape_date') ? parsePostedDate(`${Math.floor(Number(r.posted_hours_ago) / 24)} ngày trước`, pick(r, 'scrape_date')) : null);
    if (!posted) undated++;
    const ref = pick(r, 'job_id', 'id') || pick(r, 'url').split('?')[0] || stableRef(title, cleanScraped(pick(r, 'company')), posted);
    const sal = parseSalary(pick(r, 'salary'), usd);
    const [res] = await db.query(
      `INSERT IGNORE INTO market_postings (dataset_id, source_ref, title, category, location, level, posted_on, posted_month, salary_min, salary_max)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [datasetId, ref.slice(0, 160), title.slice(0, 300), pick(r, 'category', 'job_category') || null, pick(r, 'location', 'location_clean', 'city') || null,
        pick(r, 'level', 'seniority') || null, posted, monthOf(posted), sal.min, sal.max]) as unknown as [{ affectedRows: number; insertId: number }];
    if (!res.affectedRows) { skipped++; continue; }
    // A dataset without a skills column (TopCV 2026: title only) -> dictionary skills named in the title.
    const listed = parseSkillList(pick(r, 'skills', 'technical_skills', 'tags'));
    const skills = listed.length ? listed : titleSkills(title, (k) => idx.has(k));
    if (!listed.length) fromTitle++;
    rawSkills += skills.length;
    for (const s of skills) {
      const id = idx.get(skillKey(s)) ?? null;
      if (id) matched++;
      await db.query('INSERT IGNORE INTO market_posting_skills (posting_id, raw_skill, skill_id) VALUES (?, ?, ?)', [res.insertId, s.slice(0, 120), id]);
    }
    if (skills.some((x) => idx.has(skillKey(x)))) withSkill++;
    if (posted) { if (!first || posted < first) first = posted; if (!last || posted > last) last = posted; }
    inserted++;
    if (inserted % 2000 === 0) console.log(`  ${inserted} postings imported`);
  }
  await db.query(
    `UPDATE market_datasets SET row_count = (SELECT COUNT(*) FROM market_postings WHERE dataset_id = ?),
       period_start = (SELECT MIN(posted_on) FROM market_postings WHERE dataset_id = ?),
       period_end = (SELECT MAX(posted_on) FROM market_postings WHERE dataset_id = ?) WHERE id = ?`, [datasetId, datasetId, datasetId, datasetId]);
  return { read, inserted, skipped, undated, period: [first, last], skillsFromTitle: fromTitle, postingsWithDictionarySkill: withSkill, skillMatchRate: rawSkills ? +(matched / rawSkills).toFixed(3) : 0 };
}

/** mode link: record number + viewer link of every imported posting, SHA-256 of the file (provenance, s43). */
async function linkJobs(db: Connection, a: Args, rows: Iterable<Record<string, string>>, sha256: string) {
  const [jobs] = await db.query(`SELECT id, source_ref AS ref FROM job_postings WHERE source_name = ? AND origin = 'DATASET'`,
    [a.code]) as unknown as [{ id: string; ref: string }[]];
  const byRef = new Map(jobs.map((j) => [j.ref, j.id]));
  const template = a['row-url'] ?? null;
  let row = -1, linked = 0;
  for (const r of rows) {
    row++;
    const title = pick(r, 'job_title', 'title');
    const description = pick(r, 'description', 'job_description');
    if (!title || !description) continue;
    const ref = (pick(r, 'job_id', 'id', 'url') || stableRef(title, description)).slice(0, 160);
    const id = byRef.get(ref);
    if (!id) continue;
    byRef.delete(ref); // the first record of a duplicated posting is the one imported
    const url = template ? template.replace('{row}', String(row)) : null;
    await db.query('UPDATE job_postings SET source_row = ?, source_url = COALESCE(?, source_url) WHERE id = ?', [row, url, id]);
    linked++;
  }
  await db.query('UPDATE market_datasets SET file_sha256 = ? WHERE code = ?', [sha256, a.code]);
  return { records: row + 1, postingsOnScip: jobs.length, linked, notFoundInFile: byRef.size, fileSha256: sha256 };
}

async function main() {
  const a = args();
  if (!a.mode || !a.file || !a.code) {
    console.log('usage: --mode jobs|signals|retag|link --file <csv> --code <dataset-code> [--name ..] [--license ..] [--url ..] [--limit N] [--per-field N]');
    process.exit(2);
  }
  const bytes = readFileSync(a.file);
  const text = bytes.toString('utf8');
  const db = await createConnection({ uri: process.env.DATABASE_URL ?? 'mysql://sscip:sscip@localhost:3306/sscip', charset: 'utf8mb4', allowPublicKeyRetrieval: true });
  try {
    const summary = a.mode === 'jobs' ? await importJobs(db, a, csvRecords(text))
      : a.mode === 'retag' ? await retagJobs(db, a, csvRecords(text))
      : a.mode === 'link' ? await linkJobs(db, a, csvRecords(text), createHash('sha256').update(bytes).digest('hex'))
        : await importSignals(db, a, csvRecords(text));
    console.log(JSON.stringify({ dataset: a.code, mode: a.mode, ...summary }, null, 2));
  } finally {
    await db.end();
  }
}

main().catch((e) => { console.error('IMPORT FAILED:', e.message); process.exit(1); });
