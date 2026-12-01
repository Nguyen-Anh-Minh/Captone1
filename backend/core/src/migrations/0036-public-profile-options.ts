import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Skill Passport options (public competency profile, migration 0020). Additive only.
 * - public_expires_at: the shared link stops working after this time (NULL = until turned off).
 * - public_scope: which optional sections the student shares: CV skills, and the education / experience /
 *   certifications they CONFIRMED (cv_confirmed_data). NULL = previous behaviour (CV skills only).
 */
export class PublicProfileOptions1794000000036 implements MigrationInterface {
  name = 'PublicProfileOptions1794000000036';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles
      ADD COLUMN public_expires_at DATETIME(3) NULL,
      ADD COLUMN public_scope JSON NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles DROP COLUMN public_scope, DROP COLUMN public_expires_at`);
  }
}
