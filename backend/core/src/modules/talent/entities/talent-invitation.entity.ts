import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

/** An employer invites an anonymous candidate found in talent search to apply (migration 0017). */
@Entity('talent_invitations')
export class TalentInvitation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'job_id', type: 'uuid' }) jobId: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column({ name: 'invited_by', type: 'uuid', nullable: true }) invitedBy: string | null;
  @Column({ type: 'varchar' }) status: InvitationStatus;
  @Column({ type: 'varchar', nullable: true }) message: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @Column({ name: 'responded_at', type: 'datetime', precision: 3, nullable: true }) respondedAt: Date | null;
}
