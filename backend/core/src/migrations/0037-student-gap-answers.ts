import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Self-declared answers to the requirements a match explanation flags as missing or to verify (M8 "skill-gap answers",
 * docs/PROJECT_MEMO.md decision 2026-11-28): HAVE / LEARNING / NO + a short note, per skill or qualification name.
 * Shown to the student and, once they apply, to HR, always labelled "tự khai, chưa xác minh". Never an OKF input.
 * Additive only.
 */
export class StudentGapAnswers1794000000037 implements MigrationInterface {
  name = 'StudentGapAnswers1794000000037';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE student_gap_answers (
      student_id CHAR(36) NOT NULL,
      kind VARCHAR(15) NOT NULL CHECK (kind IN ('SKILL','QUALIFICATION')),
      item_key VARCHAR(160) NOT NULL,
      item_label VARCHAR(200) NOT NULL,
      answer VARCHAR(10) NOT NULL CHECK (answer IN ('HAVE','LEARNING','NO')),
      note VARCHAR(300) NULL,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (student_id, kind, item_key),
      CONSTRAINT fk_gap_answers_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE student_gap_answers');
  }
}
