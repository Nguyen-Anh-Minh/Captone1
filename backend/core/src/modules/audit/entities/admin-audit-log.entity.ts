import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type AuditOutcome = 'SUCCESS' | 'DENIED' | 'FAILED';

/** admin_audit_logs (migration 0033). Insert-only from the application: there is no update or delete path. */
@Entity('admin_audit_logs')
export class AdminAuditLog {
  @PrimaryGeneratedColumn({ type: 'bigint' }) id: string;
  @Column({ name: 'actor_id', type: 'varchar', nullable: true }) actorId: string | null;
  @Column({ name: 'actor_role', type: 'varchar' }) actorRole: string;
  @Column({ type: 'varchar' }) action: string;
  @Column({ name: 'target_type', type: 'varchar' }) targetType: string;
  @Column({ name: 'target_id', type: 'varchar', nullable: true }) targetId: string | null;
  @Column({ type: 'varchar' }) outcome: AuditOutcome;
  @Column({ name: 'request_id', type: 'varchar', nullable: true }) requestId: string | null;
  @Column({ type: 'json', nullable: true }) summary: Record<string, unknown> | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
