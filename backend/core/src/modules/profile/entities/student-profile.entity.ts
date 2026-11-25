import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ type: 'varchar', nullable: true }) headline: string | null;
  @Column({ type: 'varchar', nullable: true }) field: string | null;
  @Column({ type: 'varchar', nullable: true }) location: string | null;
  @Column({ type: 'text', nullable: true }) summary: string | null;
  @Column({ name: 'cv_facts', type: 'json', nullable: true }) cvFacts: Record<string, string> | null;
  @Column({ name: 'cv_source_version_id', type: 'char', length: 36, nullable: true }) cvSourceVersionId: string | null;
  @Column({ name: 'ai_consent_at', type: 'datetime', precision: 3, nullable: true }) aiConsentAt: Date | null;
  /** Employers may find this student in talent search (consent, off by default). */
  @Column({ type: 'boolean', default: false }) discoverable: boolean;
  @Column({ name: 'discoverable_at', type: 'datetime', precision: 3, nullable: true }) discoverableAt: Date | null;
  /** Link id of the public competency profile; null = not public (migration 0020). */
  @Column({ name: 'public_slug', type: 'varchar', nullable: true }) publicSlug: string | null;
  @Column({ name: 'public_since', type: 'datetime', precision: 3, nullable: true }) publicSince: Date | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
