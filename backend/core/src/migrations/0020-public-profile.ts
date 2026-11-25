import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Public competency profile (VERIFIED_HIRING_PLAN §6, trụ 4). Additive only.
 * public_slug: random, unguessable link id; NULL = profile not public. Turning it off clears the slug, so the old
 * link stops working at once; turning it on again gives a new link.
 */
export class PublicProfile1794000000020 implements MigrationInterface {
  name = 'PublicProfile1794000000020';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles
      ADD COLUMN public_slug VARCHAR(32) NULL,
      ADD COLUMN public_since DATETIME(3) NULL,
      ADD UNIQUE KEY ux_student_profiles_public_slug (public_slug)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles DROP INDEX ux_student_profiles_public_slug, DROP COLUMN public_since, DROP COLUMN public_slug`);
  }
}
