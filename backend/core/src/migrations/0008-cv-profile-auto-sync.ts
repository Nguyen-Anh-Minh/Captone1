import { MigrationInterface, QueryRunner } from 'typeorm';

/** Stores extracted CV sections on the student's profile and allows unknown skill levels. */
export class CvProfileAutoSync1794000000007 implements MigrationInterface {
  name = 'CvProfileAutoSync1794000000007';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_profiles
      ADD COLUMN cv_facts JSON NULL,
      ADD COLUMN cv_source_version_id CHAR(36) NULL,
      ADD INDEX ix_student_profiles_cv_source (cv_source_version_id),
      ADD CONSTRAINT fk_student_profiles_cv_source FOREIGN KEY (cv_source_version_id)
        REFERENCES cv_versions(id) ON DELETE SET NULL`);
    await q.query('ALTER TABLE student_skills MODIFY proficiency SMALLINT NULL');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('UPDATE student_skills SET proficiency = 1 WHERE proficiency IS NULL');
    await q.query('ALTER TABLE student_skills MODIFY proficiency SMALLINT NOT NULL');
    await q.query(`ALTER TABLE student_profiles
      DROP FOREIGN KEY fk_student_profiles_cv_source,
      DROP INDEX ix_student_profiles_cv_source,
      DROP COLUMN cv_source_version_id,
      DROP COLUMN cv_facts`);
  }
}
