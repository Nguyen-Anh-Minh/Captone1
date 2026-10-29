/**
 * TypeORM entities mapped onto the MySQL schema in src/migrations (ADR-05, ADR-10).
 * The schema is owned by migrations (synchronize = false). Only Core-owned tables
 * plus the AI tables Core reads (match_results) are mapped here.
 */
import {
  Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany,
  PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
import { Cv, CvVersion } from '../modules/cvs/entities/cv.entity';
import { StudentProfile } from '../modules/profile/entities/student-profile.entity';
import { StudentSkill } from '../modules/profile/entities/student-skill.entity';
import { Skill } from '../modules/skills/entities/skill.entity';
import { User } from '../modules/users/entities/user.entity';

// Entities already moved to their owning module; re-exported until every module is migrated.
export { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
export { Cv, CvVersion, ParseStatus } from '../modules/cvs/entities/cv.entity';
export { StudentProfile } from '../modules/profile/entities/student-profile.entity';
export { StudentSkill } from '../modules/profile/entities/student-skill.entity';
export { Skill } from '../modules/skills/entities/skill.entity';
export { ROLE_IDS, RoleCode, roleFromId, User } from '../modules/users/entities/user.entity';

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'owner_user_id', type: 'uuid' }) ownerUserId: string;
  @Column() name: string;
  @Column({ type: 'varchar', nullable: true }) industry: string | null;
  @Column({ name: 'size_range', type: 'varchar', nullable: true }) sizeRange: string | null;
  @Column({ type: 'varchar', nullable: true }) location: string | null;
  @Column({ type: 'varchar', nullable: true }) website: string | null;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ name: 'verification_status' }) verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export type JobStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'CLOSED';

@Entity('job_postings')
export class JobPosting {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'company_id', type: 'uuid' }) companyId: string;
  @ManyToOne(() => Company) @JoinColumn({ name: 'company_id' }) company: Company;
  @Column() title: string;
  @Column({ name: 'job_type' }) jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';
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
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
  @OneToMany(() => JobSkill, (s) => s.job, { cascade: true }) skills: JobSkill[];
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

@Entity('bookmarks')
export class Bookmark {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'job_id', type: 'uuid' }) jobId: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}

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

@Entity('application_status_history')
export class ApplicationStatusHistory {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'from_status', type: 'varchar', nullable: true }) fromStatus: string | null;
  @Column({ name: 'to_status' }) toStatus: string;
  @Column({ name: 'changed_by', type: 'uuid' }) changedBy: string;
  @Column({ type: 'varchar', nullable: true }) note: string | null;
  @CreateDateColumn({ name: 'changed_at', type: 'datetime', precision: 3 }) changedAt: Date;
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column() type: string;
  @Column() title: string;
  @Column({ type: 'text' }) body: string;
  @Column({ type: 'varchar', nullable: true }) link: string | null;
  @Column({ name: 'dedupe_key', type: 'varchar', nullable: true }) dedupeKey: string | null;
  @Column({ name: 'read_at', type: 'datetime', precision: 3, nullable: true }) readAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}

@Entity('moderation_records')
export class ModerationRecord {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'admin_id', type: 'uuid' }) adminId: string;
  @Column({ name: 'target_type' }) targetType: 'JOB' | 'USER' | 'COMPANY' | 'REVIEW';
  @Column({ name: 'target_id', type: 'uuid' }) targetId: string;
  @Column() action: 'APPROVE' | 'REJECT' | 'LOCK' | 'UNLOCK' | 'HIDE';
  @Column({ type: 'varchar', nullable: true }) reason: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}

@Entity('outbox_events')
export class OutboxEvent {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'event_id', type: 'uuid', insert: false }) eventId: string;
  @Column({ name: 'event_type' }) eventType: string;
  @Column({ type: 'json' }) payload: Record<string, unknown>;
  @Column({ default: 'PENDING' }) status: 'PENDING' | 'SENT';
  @Column({ type: 'smallint', default: 0 }) attempts: number;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @Column({ name: 'sent_at', type: 'datetime', precision: 3, nullable: true }) sentAt: Date | null;
}

@Entity('match_results')
export class MatchResult {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'cv_version_id', type: 'uuid' }) cvVersionId: string;
  @Column({ name: 'job_id', type: 'uuid' }) jobId: string;
  @Column({ name: 'display_score', type: 'smallint', nullable: true }) displayScore: number | null;
  @Column() status: 'SUCCESS' | 'NO_RESULT' | 'FAILED';
  @Column({ name: 'computed_at', type: 'datetime', precision: 3 }) computedAt: Date;
}

export const ALL_ENTITIES = [
  User, RefreshToken, StudentProfile, Skill, StudentSkill, Cv, CvVersion, Company, JobPosting,
  JobSkill, Bookmark, Application, ApplicationStatusHistory, Notification, ModerationRecord,
  OutboxEvent, MatchResult,
];
