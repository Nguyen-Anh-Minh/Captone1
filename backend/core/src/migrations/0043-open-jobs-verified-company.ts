import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * s46: a job is open to candidates only when its company is verified and not suspended (the public job board already
 * applies the same rule in Core). v_ai_open_jobs V5 = V4 + that rule, so the AI never recommends a job of a company the
 * Admin has not verified. Additive only; down restores V4.
 */
const OPEN_JOBS_V4 = `SELECT j.id, j.title, j.field, COALESCE(fs.sector, j.field) AS sector, j.description, j.requirements,
                        j.experience_months, j.content_hash, j.published_at, j.origin, j.expires_at
                        FROM job_postings j LEFT JOIN job_field_sectors fs ON fs.field = j.field
                       WHERE j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))`;
const OPEN_JOBS_V5 = `SELECT j.id, j.title, j.field, COALESCE(fs.sector, j.field) AS sector, j.description, j.requirements,
                        j.experience_months, j.content_hash, j.published_at, j.origin, j.expires_at
                        FROM job_postings j
                        JOIN companies c ON c.id = j.company_id
                        LEFT JOIN job_field_sectors fs ON fs.field = j.field
                       WHERE j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))
                         AND c.verification_status = 'VERIFIED' AND c.suspended_at IS NULL`;

export class OpenJobsVerifiedCompany1794000000043 implements MigrationInterface {
  name = 'OpenJobsVerifiedCompany1794000000043';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V5}`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V4}`);
  }
}
