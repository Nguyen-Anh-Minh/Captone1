import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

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
