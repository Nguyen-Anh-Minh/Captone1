import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * BE-2 (PHAN_CONG): company approval, interviews (HR-09), AI assistant chat (BE-3), job search indexes.
 * - companies: public logo URL, verified_at, created_at (admin list "duyệt công ty").
 * - interviews (table #29, created in 0001): who scheduled it, note, cancel reason, timestamps.
 * - assistant_conversations / assistant_messages: chat history of POST /assistant/chat (BE-3) [TO BE CONFIRMED with BE-3].
 * - job_postings: indexes for the filters of GET /jobs (status + type / salary / publish date).
 * No new index starts with a foreign-key column, so MySQL never drops an implicit FK index and `down` stays reversible.
 */
export class Be2Schema1793232000004 implements MigrationInterface {
  name = 'Be2Schema1793232000004';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE companies
      ADD COLUMN logo_url VARCHAR(500) NULL AFTER logo_key,
      ADD COLUMN verified_at DATETIME(3) NULL AFTER verification_status,
      ADD COLUMN created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      ADD INDEX ix_companies_verification_status (verification_status)`);
    await q.query(`UPDATE companies SET verified_at = CURRENT_TIMESTAMP(3) WHERE verification_status = 'VERIFIED'`);

    await q.query(`ALTER TABLE interviews
      ADD COLUMN created_by CHAR(36) NULL AFTER application_id,
      ADD COLUMN note VARCHAR(1000) NULL,
      ADD COLUMN cancel_reason VARCHAR(500) NULL,
      ADD COLUMN created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      ADD COLUMN updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      ADD INDEX ix_interviews_status_scheduled_at (status, scheduled_at),
      ADD CONSTRAINT fk_interviews_users FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL`);

    await q.query(`ALTER TABLE job_postings
      ADD INDEX ix_job_postings_status_published_at (status, published_at),
      ADD INDEX ix_job_postings_status_job_type (status, job_type),
      ADD INDEX ix_job_postings_status_salary_max (status, salary_max)`);

    await q.query(`CREATE TABLE assistant_conversations (
      id CHAR(36) PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      title VARCHAR(200) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX ix_assistant_conversations_user_id_updated_at (user_id, updated_at),
      CONSTRAINT fk_assistant_conversations_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE assistant_messages (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      conversation_id CHAR(36) NOT NULL,
      role VARCHAR(10) NOT NULL CHECK (role IN ('USER','ASSISTANT')),
      content TEXT NOT NULL,
      provider_model VARCHAR(80),
      tokens_in INT,
      tokens_out INT,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX ix_assistant_messages_conversation_id_id (conversation_id, id),
      CONSTRAINT fk_assistant_messages_assistant_conversations FOREIGN KEY (conversation_id)
        REFERENCES assistant_conversations(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS assistant_messages`);
    await q.query(`DROP TABLE IF EXISTS assistant_conversations`);
    await q.query(`ALTER TABLE job_postings
      DROP INDEX ix_job_postings_status_published_at,
      DROP INDEX ix_job_postings_status_job_type,
      DROP INDEX ix_job_postings_status_salary_max`);
    await q.query(`ALTER TABLE interviews DROP FOREIGN KEY fk_interviews_users`);
    await q.query(`ALTER TABLE interviews
      DROP INDEX ix_interviews_status_scheduled_at,
      DROP COLUMN created_by, DROP COLUMN note, DROP COLUMN cancel_reason, DROP COLUMN created_at, DROP COLUMN updated_at`);
    await q.query(`ALTER TABLE companies
      DROP INDEX ix_companies_verification_status,
      DROP COLUMN logo_url, DROP COLUMN verified_at, DROP COLUMN created_at`);
  }
}
