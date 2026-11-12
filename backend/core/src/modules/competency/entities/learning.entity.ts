import { Column, CreateDateColumn, Entity, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { LearningStatus } from '../domain/roadmap-plan';

/** The student's own learning progress on one skill (migration 0014). Never changes a skill level. */
@Entity('learning_progress')
export class LearningProgress {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'skill_id', type: 'int' }) skillId: number;
  @Column({ type: 'varchar' }) status: LearningStatus;
  @Column({ name: 'started_at', type: 'datetime', precision: 3, nullable: true }) startedAt: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}

/** AI learning plan, shared by every student, one per (skill, target level). */
export interface LearningPlanContent {
  summary: string;
  objectives: string[];
  steps: { title: string; detail: string; hours: number }[];
  practiceProject: { title: string; description: string; acceptanceCriteria: string[] };
  resources: { type: 'DOCUMENTATION' | 'COURSE' | 'TUTORIAL' | 'PRACTICE' | 'BOOK' | 'COMMUNITY'; name: string }[];
  selfCheck: string[];
}

@Entity('skill_learning_plans')
export class SkillLearningPlan {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'skill_id', type: 'int' }) skillId: number;
  @Column({ name: 'target_level', type: 'smallint' }) targetLevel: number;
  @Column({ type: 'json' }) content: LearningPlanContent;
  @Column({ name: 'generated_by' }) generatedBy: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
