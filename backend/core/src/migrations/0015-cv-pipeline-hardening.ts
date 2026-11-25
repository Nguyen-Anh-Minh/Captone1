import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CV pipeline performance + candidate data protection (docs/CV_PIPELINE_PLAN.md). Additive only.
 * - ai_jobs (P3): background LLM work Core asked for (question bank of a skill, learning plan of a skill/level).
 *   Results come back as events; Core stores the rubric / plan, then marks the job DONE or FAILED.
 * - cv_access_logs (S6): every signed download link handed out for a CV version (owner or HR of an application).
 * - cv_versions.purged_at (S6): file and extracted text deleted after the retention period; metadata stays
 *   for application history.
 * - ai_activity_logs.queue_ms (P6): how long the triggering event waited before a worker picked it up.
 */
export class CvPipelineHardening1794000000015 implements MigrationInterface {
  name = 'CvPipelineHardening1794000000015';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE ai_jobs (
      id CHAR(36) NOT NULL PRIMARY KEY,
      type VARCHAR(20) NOT NULL CHECK (type IN ('ASSESSMENT_BANK','LEARNING_PLAN')),
      ref_key VARCHAR(60) NOT NULL,
      status VARCHAR(10) NOT NULL CHECK (status IN ('PENDING','DONE','FAILED')),
      error VARCHAR(300) NULL,
      requested_by CHAR(36) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX ix_ai_jobs_type_ref_key_created_at (type, ref_key, created_at),
      CONSTRAINT fk_ai_jobs_users FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE cv_access_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      cv_version_id CHAR(36) NOT NULL,
      actor_user_id CHAR(36) NULL,
      actor_role VARCHAR(10) NOT NULL CHECK (actor_role IN ('STUDENT','BUSINESS','ADMIN')),
      purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('OWNER_DOWNLOAD','APPLICATION_REVIEW')),
      application_id CHAR(36) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX ix_cv_access_logs_cv_version_id_created_at (cv_version_id, created_at),
      CONSTRAINT fk_cv_access_logs_cv_versions FOREIGN KEY (cv_version_id) REFERENCES cv_versions(id) ON DELETE CASCADE,
      CONSTRAINT fk_cv_access_logs_users FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`ALTER TABLE cv_versions ADD COLUMN purged_at DATETIME(3) NULL`);
    await q.query(`ALTER TABLE ai_activity_logs ADD COLUMN queue_ms INT NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE ai_activity_logs DROP COLUMN queue_ms`);
    await q.query(`ALTER TABLE cv_versions DROP COLUMN purged_at`);
    await q.query(`DROP TABLE IF EXISTS cv_access_logs`);
    await q.query(`DROP TABLE IF EXISTS ai_jobs`);
  }
}
