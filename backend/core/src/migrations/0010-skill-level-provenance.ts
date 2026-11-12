import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Keeps apart where a declared skill level comes from, and where a roadmap target level comes from.
 * - student_skills.proficiency_source: SELF_REPORTED (student's own) or LEGACY (seed or before this
 *   migration: source unknown). NULL while proficiency is NULL. Existing levels are NOT promoted to verified.
 * - skill_roadmap_items.target_level_source: JOB_REQUIREMENT (job min_proficiency) or ESTIMATED_DEFAULT.
 * Additive only; down drops just these columns.
 */
export class SkillLevelProvenance1794000000010 implements MigrationInterface {
  name = 'SkillLevelProvenance1794000000010';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE student_skills
      ADD COLUMN proficiency_source VARCHAR(20) NULL,
      ADD CONSTRAINT ck_student_skills_proficiency_source CHECK (proficiency_source IN ('LEGACY','SELF_REPORTED'))`);
    await q.query(`UPDATE student_skills SET proficiency_source = 'LEGACY' WHERE proficiency IS NOT NULL`);
    await q.query(`ALTER TABLE skill_roadmap_items
      ADD COLUMN target_level_source VARCHAR(20) NULL,
      ADD CONSTRAINT ck_skill_roadmap_items_target_source CHECK (target_level_source IN ('JOB_REQUIREMENT','ESTIMATED_DEFAULT'))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE skill_roadmap_items DROP CHECK ck_skill_roadmap_items_target_source, DROP COLUMN target_level_source`);
    await q.query(`ALTER TABLE student_skills DROP CHECK ck_student_skills_proficiency_source, DROP COLUMN proficiency_source`);
  }
}
