import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Job deadline everywhere + provenance of imported postings (s43). Additive only, with a down.
 *  - v_ai_open_jobs: the AI read contract now drops a job once its expires_at has passed (Core's OPEN_JOB_SQL already
 *    did; the AI view did not, so an expired job could still be recommended) and exposes `origin`, so the
 *    recommendation pool can take SCIP postings and dataset postings in a fixed share.
 *  - job_postings.source_row: 0-based row of an imported posting in the dataset file (the source's own viewer opens
 *    that row: proof that the posting is a real one, not written by the team).
 *  - market_datasets.file_sha256: fingerprint of the exact file imported (anyone can recompute it).
 */
const OPEN_JOBS_V3 = `SELECT j.id, j.title, j.field, COALESCE(fs.sector, j.field) AS sector, j.description, j.requirements,
                        j.experience_months, j.content_hash, j.published_at
                        FROM job_postings j LEFT JOIN job_field_sectors fs ON fs.field = j.field
                       WHERE j.status = 'PUBLISHED'`;
const OPEN_JOBS_V4 = `SELECT j.id, j.title, j.field, COALESCE(fs.sector, j.field) AS sector, j.description, j.requirements,
                        j.experience_months, j.content_hash, j.published_at, j.origin, j.expires_at
                        FROM job_postings j LEFT JOIN job_field_sectors fs ON fs.field = j.field
                       WHERE j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))`;

const DATASETS_V1 = `SELECT id, code, name, kind, source_url, license, period_start, period_end, row_count, imported_at FROM market_datasets`;
const DATASETS_V2 = `SELECT id, code, name, kind, source_url, license, period_start, period_end, row_count, imported_at, file_sha256
                       FROM market_datasets`;

export class JobExpiryProvenance1794000000042 implements MigrationInterface {
  name = 'JobExpiryProvenance1794000000042';

  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE job_postings ADD COLUMN source_row INT UNSIGNED NULL');
    await q.query('ALTER TABLE market_datasets ADD COLUMN file_sha256 CHAR(64) NULL');
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V4}`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_market_datasets AS ${DATASETS_V2}`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V3}`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_market_datasets AS ${DATASETS_V1}`);
    await q.query('ALTER TABLE market_datasets DROP COLUMN file_sha256');
    await q.query('ALTER TABLE job_postings DROP COLUMN source_row');
  }
}
