import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type CvAccessPurpose = 'OWNER_DOWNLOAD' | 'APPLICATION_REVIEW';

/** One row per signed download link handed out for a CV version (CV_PIPELINE_PLAN S6). */
@Entity('cv_access_logs')
export class CvAccessLog {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'cv_version_id', type: 'uuid' }) cvVersionId: string;
  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true }) actorUserId: string | null;
  @Column({ name: 'actor_role', type: 'varchar', length: 10 }) actorRole: 'STUDENT' | 'BUSINESS' | 'ADMIN';
  @Column({ type: 'varchar', length: 20 }) purpose: CvAccessPurpose;
  @Column({ name: 'application_id', type: 'uuid', nullable: true }) applicationId: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
