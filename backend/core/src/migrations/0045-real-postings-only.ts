import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { gunzipSync } from 'zlib';
import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 2026-12-26: the job board shows real postings only.
 *  1. Databases created before this day: remove every posting written by the project (platform postings of the seeded
 *     @sscip.local employers and of the smoke-test company) with their applications, and the companies + accounts
 *     that existed only to carry them. The role accounts of 0006 (student@, hr@ … hr5@, hr-pending@) stay.
 *     Postings of any other employer are not touched. `down` cannot bring the removed rows back: use a backup.
 *  2. Load data/real-postings.json.gz: 5,000 real postings of VietJobs (MIT) with a link to their row in the source,
 *     and the 1,550 dated TopCV IT postings (CC BY 4.0) used for skill trends. Same rows as tools/import-market-data.ts
 *     produced on 2026-12-06; a posting already imported (source_name + source_ref) is skipped.
 */
const FILE = join(process.cwd(), 'data', 'real-postings.json.gz');
const IMPORTED_AT = '2026-12-06 14:41:35.000';
const BATCH = 200;
const SEEDED_OWNER = `(u.email LIKE '%@sscip.local' OR u.email LIKE '%@demo.sscip.local')`;
/** Accounts of 0023/0026/0029: hr.<company>@…; the role accounts of 0006 have no dot after "hr". */
const CARRIER_OWNER = `(u.email LIKE 'hr.%@sscip.local' OR u.email LIKE 'hr.%@demo.sscip.local')`;

type Cell = string | number | null;
type JobSkill = [name: string, requirement: 'REQUIRED' | 'PREFERRED'];
type MarketSkill = [raw: string, name: string | null];
interface Dataset { code: string; name: string; kind: string; source_url: string; license: string; period_start: string | null;
  period_end: string | null; note: string | null; file_sha256: string | null }
interface RealPostings { columns: string[]; jobs: (Cell | JobSkill[])[][]; marketColumns: string[]; market: (Cell | MarketSkill[])[][];
  datasets: Dataset[] }

export function readRealPostings(file = FILE): RealPostings {
  if (!existsSync(file)) throw new Error(`0045: ${file} not found (run from backend/core; the Docker image copies data/)`);
  return JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')) as RealPostings;
}

const chunks = <T>(rows: T[]): T[][] =>
  Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, i) => rows.slice(i * BATCH, (i + 1) * BATCH));

export class RealPostingsOnly1794000000045 implements MigrationInterface {
  name = 'RealPostingsOnly1794000000045';

  async up(q: QueryRunner): Promise<void> {
    await this.removeInventedPostings(q);
    const data = readRealPostings();
    const rows: { id: number; name: string }[] = await q.query('SELECT id, canonical_name AS name FROM skills');
    const skills = new Map(rows.map((r) => [r.name, Number(r.id)]));
    const datasets = await this.datasets(q, data);
    await this.jobs(q, data, skills);
    await this.market(q, data, skills, datasets.get('topcv-it-2026')!);
    await q.query(`UPDATE market_datasets SET row_count = (SELECT COUNT(*) FROM job_postings WHERE source_name = ?) WHERE code = ?`,
      ['vietjobs-2025', 'vietjobs-2025']);
    await q.query(`UPDATE market_datasets d SET row_count = (SELECT COUNT(*) FROM market_postings p WHERE p.dataset_id = d.id)
      WHERE d.kind = 'SIGNALS'`);
    await this.rebuildSearchIndex(q);
  }

  /**
   * MySQL drops every ngram that contains a stop word. "a" is a default stop word, so "Java" (ja, av, va) and "data"
   * matched nothing. The setting is stored with the index when it is built, so the index is dropped and built again
   * without stop words. Last step: DDL commits the transaction.
   */
  private async rebuildSearchIndex(q: QueryRunner): Promise<void> {
    await q.query('SET SESSION innodb_ft_enable_stopword = OFF');
    await q.query('ALTER TABLE job_postings DROP INDEX ft_jobs_text');
    await q.query('ALTER TABLE job_postings ADD FULLTEXT INDEX ft_jobs_text (title, description, requirements) WITH PARSER ngram');
    await q.query('SET SESSION innodb_ft_enable_stopword = ON');
  }

  /** Removes the imported real postings (market rows cascade). Invented postings are not restored. */
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DELETE FROM job_postings WHERE origin = 'DATASET' AND source_name = 'vietjobs-2025'`);
    await q.query(`DELETE FROM companies WHERE name = 'Doanh nghiệp ẩn danh · VietJobs 2025'`);
    await q.query(`DELETE FROM market_datasets WHERE code IN ('vietjobs-2025', 'topcv-it-2026')`);
  }

  private async removeInventedPostings(q: QueryRunner): Promise<void> {
    const jobs = `SELECT id FROM (SELECT j.id FROM job_postings j JOIN companies c ON c.id = j.company_id JOIN users u ON u.id = c.owner_user_id
      WHERE j.origin = 'PLATFORM' AND (${SEEDED_OWNER} OR c.name LIKE 'Smoke Co %')) invented`;
    const carriers = `SELECT id FROM (SELECT u.id FROM users u WHERE ${CARRIER_OWNER}) carriers`;
    // Children without ON DELETE CASCADE first.
    await q.query(`DELETE FROM company_reviews WHERE application_id IN (SELECT id FROM applications WHERE job_id IN (${jobs}))`);
    await q.query(`DELETE FROM applications WHERE job_id IN (${jobs})`);
    await q.query(`DELETE FROM mock_interview_sessions WHERE job_id IN (${jobs})`);
    await q.query(`DELETE FROM job_postings WHERE id IN (${jobs})`);
    await q.query(`DELETE FROM company_reviews WHERE company_id IN (SELECT id FROM companies WHERE owner_user_id IN (${carriers}))`);
    await q.query(`DELETE FROM application_status_history WHERE changed_by IN (${carriers})`);
    await q.query(`DELETE FROM users WHERE id IN (${carriers})`); // cascades their company
  }

  private async datasets(q: QueryRunner, data: RealPostings): Promise<Map<string, number>> {
    for (const d of data.datasets) {
      await q.query(`INSERT IGNORE INTO market_datasets (code, name, kind, source_url, license, period_start, period_end, note, file_sha256, imported_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.code, d.name, d.kind, d.source_url, d.license, d.period_start, d.period_end, d.note, d.file_sha256, IMPORTED_AT]);
    }
    const rows: { id: number; code: string }[] = await q.query('SELECT id, code FROM market_datasets');
    return new Map(rows.map((r) => [r.code, Number(r.id)]));
  }

  private async datasetCompany(q: QueryRunner): Promise<string> {
    const name = 'Doanh nghiệp ẩn danh · VietJobs 2025';
    const [found]: { id: string }[] = await q.query('SELECT id FROM companies WHERE name = ? LIMIT 1', [name]);
    if (found) return found.id;
    const [admin]: { id: string }[] = await q.query(`SELECT id FROM users WHERE role_id = 3 AND status = 'ACTIVE' ORDER BY created_at LIMIT 1`);
    if (!admin) throw new Error('0045: no active admin account to own the dataset company');
    const id = randomUUID();
    await q.query(`INSERT INTO companies (id, owner_user_id, name, industry, description, verification_status, verified_at)
      VALUES (?, ?, ?, 'Dữ liệu công khai', ?, 'VERIFIED', UTC_TIMESTAMP(3))`, [id, admin.id, name,
      'Tin tuyển dụng thật từ bộ dữ liệu công khai VietJobs 2025. Bộ dữ liệu không công bố tên doanh nghiệp.']);
    return id;
  }

  private async jobs(q: QueryRunner, data: RealPostings, skills: Map<string, number>): Promise<void> {
    const have: { ref: string }[] = await q.query(`SELECT source_ref AS ref FROM job_postings WHERE source_name = 'vietjobs-2025'`);
    const known = new Set(have.map((r) => r.ref));
    const at = (c: string) => data.columns.indexOf(c);
    const fresh = data.jobs.filter((r) => !known.has(r[at('source_ref')] as string));
    if (!fresh.length) return;
    const companyId = await this.datasetCompany(q);
    const cols = data.columns.filter((c) => c !== 'skills');
    for (const part of chunks(fresh)) {
      await q.query(`INSERT INTO job_postings (${cols.join(', ')}, company_id, is_remote, status, published_at, origin, source_name) VALUES
        ${part.map(() => `(${cols.map(() => '?').join(', ')}, ?, FALSE, 'PUBLISHED', ?, 'DATASET', 'vietjobs-2025')`).join(', ')}`,
        part.flatMap((r) => [...cols.map((c) => r[at(c)] as Cell), companyId, IMPORTED_AT]));
      const links = part.flatMap((r) => (r[at('skills')] as JobSkill[]).flatMap(([name, requirement]) => {
        const id = skills.get(name);
        return id ? [[r[at('id')] as string, id, requirement]] : [];
      }));
      await q.query(`INSERT IGNORE INTO job_skills (job_id, skill_id, requirement) VALUES ${links.map(() => '(?, ?, ?)').join(', ')}`, links.flat());
    }
  }

  private async market(q: QueryRunner, data: RealPostings, skills: Map<string, number>, dataset: number): Promise<void> {
    const [{ n }]: { n: number }[] = await q.query('SELECT COUNT(*) AS n FROM market_postings WHERE dataset_id = ?', [dataset]);
    if (Number(n) > 0) return;
    const at = (c: string) => data.marketColumns.indexOf(c);
    const cols = data.marketColumns.filter((c) => c !== 'skills');
    for (const part of chunks(data.market)) {
      await q.query(`INSERT INTO market_postings (dataset_id, ${cols.join(', ')}, posted_month) VALUES
        ${part.map(() => `(?, ${cols.map(() => '?').join(', ')}, ?)`).join(', ')}`,
        part.flatMap((r) => [dataset, ...cols.map((c) => r[at(c)] as Cell), r[at('posted_on')] ? `${String(r[at('posted_on')]).slice(0, 7)}-01` : null]));
    }
    const ids: { id: number; ref: string }[] = await q.query('SELECT id, source_ref AS ref FROM market_postings WHERE dataset_id = ?', [dataset]);
    const idOf = new Map(ids.map((r) => [r.ref, r.id]));
    const links = data.market.flatMap((r) => (r[at('skills')] as MarketSkill[])
      .map(([raw, name]) => [idOf.get(r[at('source_ref')] as string)!, raw, name ? skills.get(name) ?? null : null]));
    for (const part of chunks(links)) {
      await q.query(`INSERT IGNORE INTO market_posting_skills (posting_id, raw_skill, skill_id) VALUES ${part.map(() => '(?, ?, ?)').join(', ')}`, part.flat());
    }
  }
}
