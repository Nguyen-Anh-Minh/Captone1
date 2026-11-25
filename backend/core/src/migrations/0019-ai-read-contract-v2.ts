import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Read contract v2 (ADR-0003): job title and publish date for the AI's job list (talent labelling set, "Việc phù hợp"),
 * and the skill dictionary, so the AI no longer reads `skills` / `skill_aliases` directly.
 * CREATE OR REPLACE makes it safe on any database that ran some earlier draft of 0018.
 */
const OPEN_JOBS_V1 = `SELECT id, field, description, requirements, experience_months, content_hash
                        FROM job_postings WHERE status = 'PUBLISHED'`;
const OPEN_JOBS_V2 = `SELECT id, title, field, description, requirements, experience_months, content_hash, published_at
                        FROM job_postings WHERE status = 'PUBLISHED'`;

export class AiReadContractV21794000000019 implements MigrationInterface {
  name = 'AiReadContractV21794000000019';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V2}`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_skills AS SELECT id, canonical_name, is_active FROM skills`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_skill_aliases AS SELECT skill_id, alias FROM skill_aliases`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP VIEW IF EXISTS v_ai_skill_aliases`);
    await q.query(`DROP VIEW IF EXISTS v_ai_skills`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_open_jobs AS ${OPEN_JOBS_V1}`);
  }
}
