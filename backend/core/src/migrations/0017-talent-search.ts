import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Employer talent search (docs/VERIFIED_HIRING_PLAN.md §5). Additive only.
 * - student_profiles.discoverable: the student agreed that employers may find them (off by default, consent-based).
 * - talent_invitations: an employer invites a found student to apply to one job. The student stays anonymous to the
 *   employer until they accept; one invitation per (job, student).
 */
export class TalentSearch1794000000017 implements MigrationInterface {
  name = 'TalentSearch1794000000017';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles
      ADD COLUMN discoverable BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN discoverable_at DATETIME(3) NULL`);
    await q.query(`CREATE TABLE talent_invitations (
      id CHAR(36) NOT NULL PRIMARY KEY,
      job_id CHAR(36) NOT NULL,
      student_id CHAR(36) NOT NULL,
      invited_by CHAR(36) NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','DECLINED')),
      message VARCHAR(500) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      responded_at DATETIME(3) NULL,
      UNIQUE KEY ux_talent_invitations_job_student (job_id, student_id),
      INDEX ix_talent_invitations_student (student_id, created_at),
      CONSTRAINT fk_talent_invitations_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE,
      CONSTRAINT fk_talent_invitations_student FOREIGN KEY (student_id) REFERENCES student_profiles(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_talent_invitations_inviter FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS talent_invitations`);
    await q.query(`ALTER TABLE student_profiles DROP COLUMN discoverable_at, DROP COLUMN discoverable`);
  }
}
