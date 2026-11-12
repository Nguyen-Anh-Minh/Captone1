import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Every skill in a CV can be assessed: a skill without a curated rubric gets a question bank generated
 * by the AI Service (cross-checked answer keys), stored as a rubric with origin AI_GENERATED and a lower
 * confidence cap. `reviewed_at` is set when a person has reviewed the bank. Additive only.
 */
export class AiGeneratedRubrics1794000000013 implements MigrationInterface {
  name = 'AiGeneratedRubrics1794000000013';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE skill_rubrics
      ADD COLUMN origin VARCHAR(20) NOT NULL DEFAULT 'CURATED',
      ADD COLUMN generated_by VARCHAR(80) NULL,
      ADD COLUMN reviewed_at DATETIME(3) NULL,
      ADD CONSTRAINT ck_skill_rubrics_origin CHECK (origin IN ('CURATED','AI_GENERATED'))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE skill_rubrics
      DROP CHECK ck_skill_rubrics_origin,
      DROP COLUMN reviewed_at,
      DROP COLUMN generated_by,
      DROP COLUMN origin`);
  }
}
