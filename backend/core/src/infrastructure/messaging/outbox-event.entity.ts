import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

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
