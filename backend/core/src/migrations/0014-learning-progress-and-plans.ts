import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Roadmap v2: the roadmap is computed on every read; only the student's own learning progress per skill
 * and the shared AI learning plans are stored.
 * - learning_progress: NOT_STARTED / IN_PROGRESS / READY ("đã học xong, chờ đánh giá lại"), one row per
 *   (student, skill). Rows older than the student's current CV are ignored by Core (new CV = fresh roadmap).
 * - skill_learning_plans: one AI plan per (skill, target level), shared by all students.
 * skill_roadmaps / skill_roadmap_items (0004) are no longer read or written; they are kept, not dropped.
 */
export class LearningProgressAndPlans1794000000014 implements MigrationInterface {
  name = 'LearningProgressAndPlans1794000000014';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE learning_progress (
      student_id CHAR(36) NOT NULL,
      skill_id INT NOT NULL,
      status VARCHAR(12) NOT NULL CHECK (status IN ('NOT_STARTED','IN_PROGRESS','READY')),
      started_at DATETIME(3) NULL,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (student_id, skill_id),
      CONSTRAINT fk_learning_progress_student_profiles FOREIGN KEY (student_id) REFERENCES student_profiles(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_learning_progress_skills FOREIGN KEY (skill_id) REFERENCES skills(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE skill_learning_plans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skill_id INT NOT NULL,
      target_level SMALLINT NOT NULL CHECK (target_level BETWEEN 1 AND 5),
      content JSON NOT NULL,
      generated_by VARCHAR(80) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_skill_learning_plans_skill_id_target_level (skill_id, target_level),
      CONSTRAINT fk_skill_learning_plans_skills FOREIGN KEY (skill_id) REFERENCES skills(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS skill_learning_plans`);
    await q.query(`DROP TABLE IF EXISTS learning_progress`);
  }
}
