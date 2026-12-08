import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export const CAREER_LEVELS = ['INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR'] as const;
export type CareerLevel = (typeof CAREER_LEVELS)[number];
export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'FREELANCE'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

/** Optional sections of the public profile (Skill Passport). Education / experience / certifications: confirmed copy only. */
export interface PublicScope { cvSkills: boolean; education: boolean; experience: boolean; certifications: boolean }

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ type: 'varchar', nullable: true }) headline: string | null;
  @Column({ type: 'varchar', nullable: true }) field: string | null;
  @Column({ type: 'varchar', nullable: true }) location: string | null;
  @Column({ type: 'text', nullable: true }) summary: string | null;
  /** Preferences (migration 0039, TC-UM-17): shown apart from the OKF score, never an OKF input. VND per month. */
  @Column({ name: 'desired_salary_min', type: 'int', unsigned: true, nullable: true }) desiredSalaryMin: number | null;
  @Column({ name: 'desired_salary_max', type: 'int', unsigned: true, nullable: true }) desiredSalaryMax: number | null;
  @Column({ name: 'career_level', type: 'varchar', nullable: true }) careerLevel: CareerLevel | null;
  @Column({ name: 'employment_type', type: 'varchar', nullable: true }) employmentType: EmploymentType | null;
  @Column({ name: 'cv_facts', type: 'json', nullable: true }) cvFacts: Record<string, string> | null;
  @Column({ name: 'cv_source_version_id', type: 'char', length: 36, nullable: true }) cvSourceVersionId: string | null;
  @Column({ name: 'ai_consent_at', type: 'datetime', precision: 3, nullable: true }) aiConsentAt: Date | null;
  /** Employers may find this student in talent search (consent, off by default). */
  @Column({ type: 'boolean', default: false }) discoverable: boolean;
  @Column({ name: 'discoverable_at', type: 'datetime', precision: 3, nullable: true }) discoverableAt: Date | null;
  /** Link id of the public competency profile; null = not public (migration 0020). */
  @Column({ name: 'public_slug', type: 'varchar', nullable: true }) publicSlug: string | null;
  @Column({ name: 'public_since', type: 'datetime', precision: 3, nullable: true }) publicSince: Date | null;
  /** The public link stops working after this time; null = until turned off (migration 0036). */
  @Column({ name: 'public_expires_at', type: 'datetime', precision: 3, nullable: true }) publicExpiresAt: Date | null;
  /** Optional sections shared on the public profile; null = CV skills only (migration 0036). */
  @Column({ name: 'public_scope', type: 'json', nullable: true }) publicScope: PublicScope | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
