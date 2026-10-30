import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { JobPosting } from '../../jobs/entities/job-posting.entity';

export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

@Entity('applications')
export class Application {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column({ name: 'job_id', type: 'uuid' }) jobId: string;
  @ManyToOne(() => JobPosting) @JoinColumn({ name: 'job_id' }) job: JobPosting;
  @Column({ name: 'cv_version_id', type: 'uuid' }) cvVersionId: string;
  @Column({ name: 'cover_letter', type: 'text', nullable: true }) coverLetter: string | null;
  @Column() status: ApplicationStatus;
  @Column({ name: 'match_score', type: 'smallint', nullable: true }) matchScore: number | null;
  @CreateDateColumn({ name: 'applied_at', type: 'datetime', precision: 3 }) appliedAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
