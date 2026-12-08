import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Four product backlog items that failed in the 2026-12-03 test run. Additive only (new columns / tables, one unique
 * index on a table no code wrote before), each with a down.
 *  - TC-UM-17  student_profiles: desired salary range, career level, employment type (preferences, never an OKF input).
 *  - TC-JB-11  ai_feedback (table existed, unused): rating + job of a match feedback, one feedback per user and result.
 *  - TC-JB-17  job_drafts: the HR job wizard draft kept on the server, one per HR account.
 *  - TC-AI-08  ai_model_registry: approved provider / model / version / prompt version combinations (governance list;
 *              the AI Service still reads its runtime model from its own settings).
 */
export class PreferencesFeedbackDraftsModels1794000000039 implements MigrationInterface {
  name = 'PreferencesFeedbackDraftsModels1794000000039';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles
      ADD COLUMN desired_salary_min INT UNSIGNED NULL,
      ADD COLUMN desired_salary_max INT UNSIGNED NULL,
      ADD COLUMN career_level VARCHAR(20) NULL,
      ADD COLUMN employment_type VARCHAR(20) NULL,
      ADD CONSTRAINT chk_profiles_salary_range CHECK (desired_salary_min IS NULL OR desired_salary_max IS NULL OR desired_salary_max >= desired_salary_min),
      ADD CONSTRAINT chk_profiles_career_level CHECK (career_level IS NULL OR career_level IN ('INTERN','FRESHER','JUNIOR','MIDDLE','SENIOR')),
      ADD CONSTRAINT chk_profiles_employment_type CHECK (employment_type IS NULL OR employment_type IN ('FULL_TIME','PART_TIME','INTERNSHIP','FREELANCE'))`);

    await q.query(`ALTER TABLE ai_feedback
      ADD COLUMN rating VARCHAR(12) NULL,
      ADD COLUMN job_id CHAR(36) NULL,
      ADD COLUMN updated_at DATETIME(3) NULL,
      ADD CONSTRAINT chk_ai_feedback_rating CHECK (rating IS NULL OR rating IN ('TOO_HIGH','ABOUT_RIGHT','TOO_LOW')),
      ADD UNIQUE INDEX uq_ai_feedback_user_result (user_id, result_type, result_id),
      ADD INDEX ix_ai_feedback_created (created_at)`);

    await q.query(`CREATE TABLE job_drafts (
      user_id CHAR(36) NOT NULL PRIMARY KEY,
      company_id CHAR(36) NOT NULL,
      payload JSON NOT NULL,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      CONSTRAINT fk_job_drafts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_job_drafts_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    )`);

    await q.query(`CREATE TABLE ai_model_registry (
      id INT AUTO_INCREMENT PRIMARY KEY,
      provider VARCHAR(40) NOT NULL,
      model VARCHAR(80) NOT NULL,
      model_version VARCHAR(40) NOT NULL DEFAULT '',
      prompt_version VARCHAR(60) NOT NULL DEFAULT '',
      purpose VARCHAR(30) NOT NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE',
      note VARCHAR(300) NULL,
      created_by CHAR(36) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      retired_at DATETIME(3) NULL,
      CONSTRAINT chk_ai_models_status CHECK (status IN ('ACTIVE','RETIRED')),
      CONSTRAINT chk_ai_models_purpose CHECK (purpose IN ('CV_PARSE','CV_HIGHLIGHTS','ASSISTANT','ASSESSMENT','LEARNING_PLAN','MATCHING','OTHER')),
      UNIQUE INDEX uq_ai_models_combo (provider, model, model_version, prompt_version),
      CONSTRAINT fk_ai_models_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE ai_model_registry');
    await q.query('DROP TABLE job_drafts');
    // MySQL dropped the FK's own index (fk_ai_feedback_user) when uq_ai_feedback_user_result (user_id, …) was added, so
    // the unique index now backs the foreign key: recreate the original index first, then drop the unique one.
    // (Fixed 2026-12-06 after the migration test "revert" failed: "needed in a foreign key constraint". up is unchanged.)
    await q.query('ALTER TABLE ai_feedback ADD INDEX fk_ai_feedback_user (user_id)');
    await q.query(`ALTER TABLE ai_feedback
      DROP CHECK chk_ai_feedback_rating,
      DROP INDEX uq_ai_feedback_user_result,
      DROP INDEX ix_ai_feedback_created,
      DROP COLUMN rating, DROP COLUMN job_id, DROP COLUMN updated_at`);
    await q.query(`ALTER TABLE student_profiles
      DROP CHECK chk_profiles_salary_range,
      DROP CHECK chk_profiles_career_level,
      DROP CHECK chk_profiles_employment_type,
      DROP COLUMN desired_salary_min, DROP COLUMN desired_salary_max, DROP COLUMN career_level, DROP COLUMN employment_type`);
  }
}
