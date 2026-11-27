import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Structured education / certification / licence requirements of a job (docs/evaluation/SCORING_METHODOLOGY.md §4).
 * Before this, a job could only state them in free text, so matching could neither score nor check them.
 * Additive only: a new table and a new AI read-contract view (ADR-0003); no existing row is changed.
 *
 * kind = DEGREE (name = VOCATIONAL | COLLEGE | BACHELOR | MASTER | DOCTORATE, the minimum level),
 *        MAJOR (field of study, any listed one is accepted), CERTIFICATION, LICENSE.
 */
export class JobQualifications1794000000030 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE job_qualifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        job_id CHAR(36) NOT NULL,
        kind VARCHAR(16) NOT NULL,
        name VARCHAR(200) NOT NULL,
        requirement VARCHAR(10) NOT NULL DEFAULT 'REQUIRED',
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        CONSTRAINT fk_job_qualifications_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE,
        CONSTRAINT uq_job_qualifications UNIQUE (job_id, kind, name),
        CONSTRAINT ck_job_qualifications_kind CHECK (kind IN ('DEGREE','MAJOR','CERTIFICATION','LICENSE')),
        CONSTRAINT ck_job_qualifications_req CHECK (requirement IN ('REQUIRED','PREFERRED'))
      )`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_job_qualifications AS
      SELECT job_id, kind, name, requirement FROM job_qualifications`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP VIEW IF EXISTS v_ai_job_qualifications');
    await q.query('DROP TABLE IF EXISTS job_qualifications');
  }
}
