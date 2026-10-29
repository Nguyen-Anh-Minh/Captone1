import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Owned and written by the AI Service (ADR-05); Core only reads it. */
@Entity('match_results')
export class MatchResult {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'cv_version_id', type: 'uuid' }) cvVersionId: string;
  @Column({ name: 'job_id', type: 'uuid' }) jobId: string;
  @Column({ name: 'display_score', type: 'smallint', nullable: true }) displayScore: number | null;
  @Column() status: 'SUCCESS' | 'NO_RESULT' | 'FAILED';
  @Column({ name: 'computed_at', type: 'datetime', precision: 3 }) computedAt: Date;
}
