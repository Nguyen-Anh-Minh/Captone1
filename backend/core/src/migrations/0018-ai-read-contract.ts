import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Read contract for the AI Service (ADR-05, docs/adr/0003). The AI Service reads Core-owned data only through these
 * views, so a Core migration that renames or reshapes a table must keep the views working, and CI's migration
 * up/down/up plus the AI repository integration tests catch it. Additive only: views hold no data.
 * Frozen: this migration already ran on team databases. Later view changes go in new migrations (0019…).
 */
const VIEWS: Record<string, string> = {
  v_ai_open_jobs: `SELECT id, field, description, requirements, experience_months, content_hash
                     FROM job_postings WHERE status = 'PUBLISHED'`,
  v_ai_job_requirements: `SELECT js.job_id, s.canonical_name AS skill_name, js.requirement, js.min_proficiency AS min_level
                            FROM job_skills js JOIN skills s ON s.id = js.skill_id`,
  v_ai_cv_owner: `SELECT v.id AS cv_version_id, c.student_id, c.created_at AS cv_created_at, u.full_name
                    FROM cv_versions v JOIN cvs c ON c.id = v.cv_id JOIN users u ON u.id = c.student_id`,
  v_ai_declared_levels: `SELECT student_id, skill_id, proficiency AS level FROM student_skills`,
  v_ai_assessed_levels: `SELECT a.student_id, a.skill_id, a.assessed_level AS level, a.graded_at,
                                (r.origin = 'AI_GENERATED' AND r.reviewed_at IS NULL) AS unreviewed
                           FROM skill_assessment_attempts a JOIN skill_rubrics r ON r.id = a.rubric_id
                          WHERE a.status = 'GRADED' AND a.result = 'ASSESSED'`,
  v_ai_skill_relations: `SELECT r.id, a.canonical_name AS from_skill, b.canonical_name AS to_skill, r.relation, r.weight
                           FROM skill_relations r JOIN skills a ON a.id = r.skill_id JOIN skills b ON b.id = r.related_skill_id
                          WHERE a.is_active AND b.is_active`,
};

export class AiReadContract1794000000018 implements MigrationInterface {
  name = 'AiReadContract1794000000018';

  async up(q: QueryRunner): Promise<void> {
    for (const [name, sql] of Object.entries(VIEWS)) await q.query(`CREATE OR REPLACE VIEW ${name} AS ${sql}`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const name of Object.keys(VIEWS).reverse()) await q.query(`DROP VIEW IF EXISTS ${name}`);
  }
}
