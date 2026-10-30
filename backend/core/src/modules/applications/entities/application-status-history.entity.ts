import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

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
