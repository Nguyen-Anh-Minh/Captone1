import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Company } from '../../companies/entities/company.entity';
import { Skill } from '../../skills/entities/skill.entity';

// JobPosting and JobSkill reference each other, so they share one file to avoid a circular import.
export type JobStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'CLOSED';

@Entity('job_postings')
export class JobPosting {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'company_id', type: 'uuid' }) companyId: string;
  @ManyToOne(() => Company) @JoinColumn({ name: 'company_id' }) company: Company;
  @Column() title: string;
  @Column({ name: 'job_type' }) jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
  @Column() field: string;
  @Column() location: string;
  @Column({ name: 'is_remote' }) isRemote: boolean;
  @Column({ name: 'salary_min', type: 'int', nullable: true }) salaryMin: number | null;
  @Column({ name: 'salary_max', type: 'int', nullable: true }) salaryMax: number | null;
  @Column({ type: 'text' }) description: string;
  @Column({ type: 'text' }) requirements: string;
  @Column({ type: 'text', nullable: true }) benefits: string | null;
  @Column({ name: 'experience_months', type: 'smallint', nullable: true }) experienceMonths: number | null;
  @Column() status: JobStatus;
  @Column({ name: 'content_hash' }) contentHash: string;
  @Column({ name: 'published_at', type: 'datetime', precision: 3, nullable: true }) publishedAt: Date | null;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3, nullable: true }) expiresAt: Date | null;
  /** Migration 0040: PLATFORM = posted by an HR account; DATASET = real posting imported from a public dataset (read-only). */
  @Column({ type: 'varchar', length: 16, default: 'PLATFORM' }) origin: 'PLATFORM' | 'DATASET';
  @Column({ name: 'source_name', type: 'varchar', length: 120, nullable: true }) sourceName: string | null;
  @Column({ name: 'source_ref', type: 'varchar', length: 160, nullable: true, select: false }) sourceRef: string | null;
  @Column({ name: 'source_url', type: 'varchar', length: 500, nullable: true }) sourceUrl: string | null;
  /** Migration 0042: 0-based row of the posting in the imported dataset file (provenance; null for SCIP postings). */
  @Column({ name: 'source_row', type: 'int', unsigned: true, nullable: true }) sourceRow: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
  @OneToMany(() => JobSkill, (s) => s.job, { cascade: true }) skills: JobSkill[];
  @OneToMany(() => JobQualification, (r) => r.job, { cascade: true }) qualifications: JobQualification[];
}

/** Structured education / certification / licence requirement (migration 0030, domain/qualifications.ts). */
@Entity('job_qualifications')
export class JobQualification {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'job_id', type: 'uuid' }) jobId: string;
  @ManyToOne(() => JobPosting, (j) => j.qualifications, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'job_id' }) job: JobPosting;
  @Column() kind: 'DEGREE' | 'MAJOR' | 'CERTIFICATION' | 'LICENSE';
  @Column() name: string;
  @Column() requirement: 'REQUIRED' | 'PREFERRED';
}

@Entity('job_skills')
export class JobSkill {
  @PrimaryColumn({ name: 'job_id', type: 'uuid' }) jobId: string;
  @PrimaryColumn({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => JobPosting, (j) => j.skills, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'job_id' }) job: JobPosting;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column() requirement: 'REQUIRED' | 'PREFERRED';
  @Column({ name: 'min_proficiency', type: 'smallint', nullable: true }) minProficiency: number | null;
}
