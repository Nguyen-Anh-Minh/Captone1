import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The student's reviewed copy of what was read from one CV version: education, experience, certifications
 * (docs/CV_REVIEW_CONFIRM_PLAN.md). Additive only. `cv_versions.parsed_data` stays AI-owned (ADR-05) and unchanged.
 * - confirmed_at NULL = draft; set when the student confirms.
 * - row_version: optimistic concurrency (two tabs editing the same CV).
 * Rows go with their CV version (ON DELETE CASCADE) and are deleted when the CV file is purged (retention).
 */
export class CvConfirmedData1794000000035 implements MigrationInterface {
  name = 'CvConfirmedData1794000000035';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE cv_confirmed_data (
      cv_version_id CHAR(36) PRIMARY KEY,
      student_id CHAR(36) NOT NULL,
      data JSON NOT NULL,
      row_version INT NOT NULL DEFAULT 1,
      confirmed_at DATETIME(3) NULL,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX ix_cv_confirmed_student (student_id),
      CONSTRAINT fk_cv_confirmed_version FOREIGN KEY (cv_version_id) REFERENCES cv_versions(id) ON DELETE CASCADE,
      CONSTRAINT fk_cv_confirmed_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE cv_confirmed_data');
  }
}
