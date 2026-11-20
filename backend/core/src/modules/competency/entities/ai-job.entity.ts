import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type AiJobType = 'ASSESSMENT_BANK' | 'LEARNING_PLAN';
export type AiJobStatus = 'PENDING' | 'DONE' | 'FAILED';

/** Background LLM work Core asked the AI Service for (CV_PIPELINE_PLAN P3). Shared content: no personal data. */
@Entity('ai_jobs')
export class AiJob {
  @PrimaryColumn({ type: 'char', length: 36 }) id: string;
  @Column({ type: 'varchar', length: 20 }) type: AiJobType;
  /** What the job produces: the skill id for a bank, "skillId:level" for a plan. */
  @Column({ name: 'ref_key', type: 'varchar', length: 60 }) refKey: string;
  @Column({ type: 'varchar', length: 10 }) status: AiJobStatus;
  @Column({ type: 'varchar', length: 300, nullable: true }) error: string | null;
  @Column({ name: 'requested_by', type: 'char', length: 36, nullable: true }) requestedBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
