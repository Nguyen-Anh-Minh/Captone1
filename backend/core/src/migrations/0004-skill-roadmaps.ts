import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ST-12 learning roadmap, module `competency` (DATABASE_CONVENTIONS tables #32 `skill_roadmaps`,
 * #33 `skill_roadmap_items`). One roadmap per student and target job; job_id NULL = all open jobs.
 * `target_key` makes that pair unique even when job_id is NULL (MySQL allows repeated NULLs in UNIQUE).
 */
export class SkillRoadmaps1793232000003 implements MigrationInterface {
  name = 'SkillRoadmaps1793232000003';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE skill_roadmaps (
      id CHAR(36) PRIMARY KEY,
      student_id CHAR(36) NOT NULL,
      job_id CHAR(36),
      target_key CHAR(36) NOT NULL,
      title VARCHAR(250) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_skill_roadmaps_student_id_target_key (student_id, target_key),
      CONSTRAINT fk_skill_roadmaps_student_profiles FOREIGN KEY (student_id) REFERENCES student_profiles(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_roadmaps_job_postings FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE skill_roadmap_items (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      roadmap_id CHAR(36) NOT NULL,
      skill_id INT NOT NULL,
      priority SMALLINT NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
      display_order INT NOT NULL CHECK (display_order > 0),
      current_level SMALLINT,
      target_level SMALLINT NOT NULL CHECK (target_level BETWEEN 1 AND 5),
      demand_count INT NOT NULL DEFAULT 0,
      estimated_hours DECIMAL(8,2) CHECK (estimated_hours >= 0),
      learning_guidance TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED' CHECK (status IN ('NOT_STARTED','IN_PROGRESS','COMPLETED')),
      completed_at DATETIME(3),
      UNIQUE KEY ux_skill_roadmap_items_roadmap_id_skill_id (roadmap_id, skill_id),
      CONSTRAINT fk_skill_roadmap_items_skill_roadmaps FOREIGN KEY (roadmap_id) REFERENCES skill_roadmaps(id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_roadmap_items_skills FOREIGN KEY (skill_id) REFERENCES skills(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS skill_roadmap_items`);
    await q.query(`DROP TABLE IF EXISTS skill_roadmaps`);
  }
}
