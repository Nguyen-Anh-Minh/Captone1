/**
 * TypeORM entities mapped onto the MySQL schema in src/migrations (ADR-05, ADR-10).
 * The schema is owned by migrations (synchronize = false). Only Core-owned tables
 * plus the AI tables Core reads (match_results) are mapped here.
 */
import {
  Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany,
  PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';

export enum RoleCode { STUDENT = 'STUDENT', BUSINESS = 'BUSINESS', ADMIN = 'ADMIN' }
export const ROLE_IDS: Record<RoleCode, number> = { STUDENT: 1, BUSINESS: 2, ADMIN: 3 };
export const roleFromId = (id: number): RoleCode =>
  (Object.keys(ROLE_IDS) as RoleCode[]).find((k) => ROLE_IDS[k] === id)!;

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() email: string;
  @Column({ name: 'password_hash', type: 'varchar', nullable: true, select: false }) passwordHash: string | null;
  @Column({ name: 'google_sub', type: 'varchar', nullable: true }) googleSub: string | null;
  @Column({ name: 'role_id', type: 'smallint' }) roleId: number;
  @Column({ name: 'full_name' }) fullName: string;
  @Column({ type: 'varchar', nullable: true }) phone: string | null;
  @Column() status: 'PENDING' | 'ACTIVE' | 'LOCKED';
  @Column({ name: 'last_login_at', type: 'datetime', precision: 3, nullable: true }) lastLoginAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ name: 'token_hash' }) tokenHash: string;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 }) expiresAt: Date;
  @Column({ name: 'revoked_at', type: 'datetime', precision: 3, nullable: true }) revokedAt: Date | null;
}

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ type: 'varchar', nullable: true }) headline: string | null;
  @Column({ type: 'varchar', nullable: true }) field: string | null;
  @Column({ type: 'varchar', nullable: true }) location: string | null;
  @Column({ type: 'text', nullable: true }) summary: string | null;
  @Column({ name: 'ai_consent_at', type: 'datetime', precision: 3, nullable: true }) aiConsentAt: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}

@Entity('skills')
export class Skill {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'canonical_name' }) canonicalName: string;
  @Column({ type: 'varchar', nullable: true }) category: string | null;
  @Column({ name: 'is_active' }) isActive: boolean;
}

@Entity('student_skills')
export class StudentSkill {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'skill_id', type: 'int' }) skillId: number;
  @Column({ type: 'smallint' }) proficiency: number;
  @Column({ type: 'decimal', precision: 3, scale: 1, nullable: true }) years: string | null;
}

@Entity('cvs')
export class Cv {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column() name: string;
  @Column({ name: 'is_default' }) isDefault: boolean;
  @Column({ name: 'deleted_at', type: 'datetime', precision: 3, nullable: true }) deletedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @OneToMany(() => CvVersion, (v) => v.cv) versions: CvVersion[];
}

export type ParseStatus = 'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED';

@Entity('cv_versions')
export class CvVersion {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'cv_id', type: 'uuid' }) cvId: string;
  @ManyToOne(() => Cv, (c) => c.versions) @JoinColumn({ name: 'cv_id' }) cv: Cv;
  @Column({ name: 'version_no' }) versionNo: number;
  @Column({ name: 'storage_key' }) storageKey: string;
  @Column({ name: 'mime_type' }) mimeType: string;
  @Column({ name: 'file_size' }) fileSize: number;
  @Column() checksum: string;
  @Column({ name: 'parse_status' }) parseStatus: ParseStatus;
  @Column({ name: 'parse_error', type: 'varchar', nullable: true }) parseError: string | null;
  @Column({ name: 'parsed_data', type: 'json', nullable: true }) parsedData: unknown;
  @Column({ name: 'ats_score', type: 'smallint', nullable: true }) atsScore: number | null;
  @CreateDateColumn({ name: 'uploaded_at', type: 'datetime', precision: 3 }) uploadedAt: Date;
  @Column({ name: 'parsed_at', type: 'datetime', precision: 3, nullable: true }) parsedAt: Date | null;
}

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
