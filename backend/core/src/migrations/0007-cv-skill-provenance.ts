import { MigrationInterface, QueryRunner } from 'typeorm';

/** Records which CV version the student last confirmed as the source of each profile skill. */
export class CvSkillProvenance1794000000006 implements MigrationInterface {
  name = 'CvSkillProvenance1794000000006';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_skills
      ADD COLUMN source_cv_version_id CHAR(36) NULL,
      ADD INDEX ix_student_skills_source_cv (source_cv_version_id),
      ADD CONSTRAINT fk_student_skills_source_cv FOREIGN KEY (source_cv_version_id)
        REFERENCES cv_versions(id) ON DELETE SET NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_skills
      DROP FOREIGN KEY fk_student_skills_source_cv,
      DROP INDEX ix_student_skills_source_cv,
      DROP COLUMN source_cv_version_id`);
  }
}
