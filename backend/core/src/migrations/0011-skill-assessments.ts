import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Skill assessment, module `competency` (replaces the planned-only `competency_assessments` /
 * `competency_skill_scores` of DATABASE_CONVENTIONS, which no migration ever created).
 * Versioned rubric -> competencies (one level each) -> choice questions with an answer key kept server-side.
 * Attempts are immutable history: a new attempt never overwrites an old one. assessed_level 0–5 is set
 * only when status = GRADED and result = ASSESSED; INSUFFICIENT_DATA keeps it NULL.
 */
export class SkillAssessments1794000000011 implements MigrationInterface {
  name = 'SkillAssessments1794000000011';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE skill_rubrics (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skill_id INT NOT NULL,
      code VARCHAR(40) NOT NULL,
      version SMALLINT NOT NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','ACTIVE','RETIRED')),
      pass_ratio DECIMAL(4,3) NOT NULL CHECK (pass_ratio > 0 AND pass_ratio <= 1),
      min_answered_ratio DECIMAL(4,3) NOT NULL CHECK (min_answered_ratio >= 0 AND min_answered_ratio <= 1),
      min_questions_per_level SMALLINT NOT NULL DEFAULT 3 CHECK (min_questions_per_level >= 1),
      max_confidence DECIMAL(4,3) NOT NULL DEFAULT 0.9 CHECK (max_confidence > 0 AND max_confidence <= 1),
      time_limit_minutes SMALLINT NOT NULL DEFAULT 30 CHECK (time_limit_minutes > 0),
      max_attempts_per_day SMALLINT NOT NULL DEFAULT 3 CHECK (max_attempts_per_day > 0),
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_skill_rubrics_code (code),
      UNIQUE KEY ux_skill_rubrics_skill_id_version (skill_id, version),
      CONSTRAINT fk_skill_rubrics_skills FOREIGN KEY (skill_id) REFERENCES skills(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE skill_competencies (
      id INT AUTO_INCREMENT PRIMARY KEY,
      rubric_id INT NOT NULL,
      code VARCHAR(40) NOT NULL,
      name VARCHAR(160) NOT NULL,
      level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 5),
      UNIQUE KEY ux_skill_competencies_rubric_id_code (rubric_id, code),
      CONSTRAINT fk_skill_competencies_skill_rubrics FOREIGN KEY (rubric_id) REFERENCES skill_rubrics(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE assessment_questions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      rubric_id INT NOT NULL,
      competency_id INT NOT NULL,
      type VARCHAR(20) NOT NULL CHECK (type IN ('MCQ','CODE_READING')),
      prompt TEXT NOT NULL,
      code_snippet TEXT NULL,
      options JSON NOT NULL,
      answer_key VARCHAR(10) NOT NULL,
      max_points SMALLINT NOT NULL DEFAULT 1 CHECK (max_points > 0),
      display_order INT NOT NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','RETIRED')),
      INDEX ix_assessment_questions_rubric (rubric_id, status, display_order),
      CONSTRAINT fk_assessment_questions_skill_rubrics FOREIGN KEY (rubric_id) REFERENCES skill_rubrics(id) ON DELETE CASCADE,
      CONSTRAINT fk_assessment_questions_skill_competencies FOREIGN KEY (competency_id) REFERENCES skill_competencies(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE skill_assessment_attempts (
      id CHAR(36) PRIMARY KEY,
      student_id CHAR(36) NOT NULL,
      skill_id INT NOT NULL,
      rubric_id INT NOT NULL,
      scoring_version VARCHAR(40) NOT NULL,
      status VARCHAR(12) NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS','GRADED','EXPIRED')),
      result VARCHAR(20) NULL CHECK (result IN ('ASSESSED','INSUFFICIENT_DATA')),
      score DECIMAL(5,4) NULL CHECK (score BETWEEN 0 AND 1),
      assessed_level SMALLINT NULL CHECK (assessed_level BETWEEN 0 AND 5),
      confidence DECIMAL(4,3) NULL CHECK (confidence BETWEEN 0 AND 1),
      question_snapshot JSON NOT NULL,
      breakdown JSON NULL,
      started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      expires_at DATETIME(3) NOT NULL,
      submitted_at DATETIME(3) NULL,
      graded_at DATETIME(3) NULL,
      CONSTRAINT ck_skill_assessment_attempts_level_needs_result CHECK (assessed_level IS NULL OR result = 'ASSESSED'),
      INDEX ix_skill_assessment_attempts_student_skill (student_id, skill_id, graded_at),
      INDEX ix_skill_assessment_attempts_student_started (student_id, started_at),
      CONSTRAINT fk_skill_assessment_attempts_student_profiles FOREIGN KEY (student_id) REFERENCES student_profiles(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_assessment_attempts_skills FOREIGN KEY (skill_id) REFERENCES skills(id),
      CONSTRAINT fk_skill_assessment_attempts_skill_rubrics FOREIGN KEY (rubric_id) REFERENCES skill_rubrics(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
    await q.query(`CREATE TABLE skill_assessment_answers (
      attempt_id CHAR(36) NOT NULL,
      question_id INT NOT NULL,
      answer VARCHAR(10) NULL,
      points_awarded DECIMAL(5,2) NOT NULL DEFAULT 0,
      max_points SMALLINT NOT NULL,
      is_correct BOOLEAN NOT NULL DEFAULT FALSE,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (attempt_id, question_id),
      CONSTRAINT fk_skill_assessment_answers_attempts FOREIGN KEY (attempt_id) REFERENCES skill_assessment_attempts(id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_assessment_answers_questions FOREIGN KEY (question_id) REFERENCES assessment_questions(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS skill_assessment_answers`);
    await q.query(`DROP TABLE IF EXISTS skill_assessment_attempts`);
    await q.query(`DROP TABLE IF EXISTS assessment_questions`);
    await q.query(`DROP TABLE IF EXISTS skill_competencies`);
    await q.query(`DROP TABLE IF EXISTS skill_rubrics`);
  }
}
