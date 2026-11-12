import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import { Skill } from '../../skills/entities/skill.entity';
import type { AssessmentResult, CompetencyScore, LevelGroupScore } from '../domain/assessment-scoring';

// Skill assessment (migration 0011). Rubric, competencies and questions are versioned seed data;
// attempts and answers are the student's immutable history. One file: the entities reference each other.

export type RubricStatus = 'DRAFT' | 'ACTIVE' | 'RETIRED';
/** CURATED = written and reviewed by people; AI_GENERATED = AI Service bank with cross-checked keys. */
export type RubricOrigin = 'CURATED' | 'AI_GENERATED';
export type QuestionType = 'MCQ' | 'CODE_READING';
export type AttemptStatus = 'IN_PROGRESS' | 'GRADED' | 'EXPIRED';

/** DECIMAL columns come back from mysql2 as strings. */
const decimal = { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

@Entity('skill_rubrics')
export class SkillRubric {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column() code: string;
  @Column({ type: 'smallint' }) version: number;
  @Column({ type: 'varchar' }) status: RubricStatus;
  @Column({ name: 'pass_ratio', type: 'decimal', precision: 4, scale: 3, transformer: decimal }) passRatio: number;
  @Column({ name: 'min_answered_ratio', type: 'decimal', precision: 4, scale: 3, transformer: decimal }) minAnsweredRatio: number;
  @Column({ name: 'min_questions_per_level', type: 'smallint' }) minQuestionsPerLevel: number;
  @Column({ name: 'max_confidence', type: 'decimal', precision: 4, scale: 3, transformer: decimal }) maxConfidence: number;
  @Column({ name: 'time_limit_minutes', type: 'smallint' }) timeLimitMinutes: number;
  @Column({ name: 'max_attempts_per_day', type: 'smallint' }) maxAttemptsPerDay: number;
  @Column({ type: 'varchar', default: 'CURATED' }) origin: RubricOrigin;
  @Column({ name: 'generated_by', type: 'varchar', nullable: true }) generatedBy: string | null;
  @Column({ name: 'reviewed_at', type: 'datetime', precision: 3, nullable: true }) reviewedAt: Date | null;
}

@Entity('skill_competencies')
export class SkillCompetency {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'rubric_id', type: 'int' }) rubricId: number;
  @Column() code: string;
  @Column() name: string;
  @Column({ type: 'smallint' }) level: number;
}

@Entity('assessment_questions')
export class AssessmentQuestion {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'rubric_id', type: 'int' }) rubricId: number;
  @Column({ name: 'competency_id', type: 'int' }) competencyId: number;
  @ManyToOne(() => SkillCompetency) @JoinColumn({ name: 'competency_id' }) competency: SkillCompetency;
  @Column({ type: 'varchar' }) type: QuestionType;
  @Column({ type: 'text' }) prompt: string;
  @Column({ name: 'code_snippet', type: 'text', nullable: true }) codeSnippet: string | null;
  @Column({ type: 'json' }) options: { key: string; text: string }[];
  /** Never sent to the client. */
  @Column({ name: 'answer_key' }) answerKey: string;
  @Column({ name: 'max_points', type: 'smallint' }) maxPoints: number;
  @Column({ name: 'display_order', type: 'int' }) displayOrder: number;
  @Column({ type: 'varchar' }) status: 'ACTIVE' | 'RETIRED';
}

/** Frozen copy of a question as shown in one attempt, so an old result stays explainable. */
export interface QuestionSnapshot {
  id: number;
  type: QuestionType;
  competencyCode: string;
  competencyName: string;
  level: number;
  prompt: string;
  codeSnippet: string | null;
  options: { key: string; text: string }[];
  maxPoints: number;
  answerKey: string;
}

export interface AttemptBreakdown {
  answeredRatio: number;
  competencies: CompetencyScore[];
  levels: LevelGroupScore[];
  levelRule: string;
}

@Entity('skill_assessment_attempts')
export class SkillAssessmentAttempt {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column({ name: 'rubric_id', type: 'int' }) rubricId: number;
  @ManyToOne(() => SkillRubric) @JoinColumn({ name: 'rubric_id' }) rubric: SkillRubric;
  @Column({ name: 'scoring_version' }) scoringVersion: string;
  @Column({ type: 'varchar' }) status: AttemptStatus;
  @Column({ type: 'varchar', nullable: true }) result: AssessmentResult | null;
  @Column({ type: 'decimal', precision: 5, scale: 4, nullable: true, transformer: decimal }) score: number | null;
  @Column({ name: 'assessed_level', type: 'smallint', nullable: true }) assessedLevel: number | null;
  @Column({ type: 'decimal', precision: 4, scale: 3, nullable: true, transformer: decimal }) confidence: number | null;
  @Column({ name: 'question_snapshot', type: 'json' }) questionSnapshot: QuestionSnapshot[];
  @Column({ type: 'json', nullable: true }) breakdown: AttemptBreakdown | null;
  @CreateDateColumn({ name: 'started_at', type: 'datetime', precision: 3 }) startedAt: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 }) expiresAt: Date;
  @Column({ name: 'submitted_at', type: 'datetime', precision: 3, nullable: true }) submittedAt: Date | null;
  @Column({ name: 'graded_at', type: 'datetime', precision: 3, nullable: true }) gradedAt: Date | null;
}

@Entity('skill_assessment_answers')
export class SkillAssessmentAnswer {
  @PrimaryColumn({ name: 'attempt_id', type: 'uuid' }) attemptId: string;
  @PrimaryColumn({ name: 'question_id', type: 'int' }) questionId: number;
  @Column({ type: 'varchar', nullable: true }) answer: string | null;
  @Column({ name: 'points_awarded', type: 'decimal', precision: 5, scale: 2, transformer: decimal }) pointsAwarded: number;
  @Column({ name: 'max_points', type: 'smallint' }) maxPoints: number;
  @Column({ name: 'is_correct', type: 'boolean' }) isCorrect: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
