import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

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
