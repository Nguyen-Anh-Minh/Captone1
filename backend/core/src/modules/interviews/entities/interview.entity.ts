import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Application } from '../../applications/entities/application.entity';

export type InterviewStatus = 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'DONE';
export type InterviewMode = 'ONLINE' | 'ONSITE';
/** Statuses of an upcoming interview (not cancelled, not done). */
export const ACTIVE_INTERVIEW_STATUSES: readonly InterviewStatus[] = ['SCHEDULED', 'RESCHEDULED'];

/** HR-09: table `interviews` (0001 + 0005). */
@Entity('interviews')
export class Interview {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @ManyToOne(() => Application) @JoinColumn({ name: 'application_id' }) application: Application;
  @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
  @Column({ name: 'scheduled_at', type: 'datetime', precision: 3 }) scheduledAt: Date;
  @Column({ name: 'duration_min', type: 'smallint' }) durationMin: number;
  @Column() mode: InterviewMode;
  @Column({ name: 'location_or_link', type: 'varchar', nullable: true }) locationOrLink: string | null;
  @Column({ type: 'varchar', nullable: true }) note: string | null;
  @Column() status: InterviewStatus;
  @Column({ name: 'cancel_reason', type: 'varchar', nullable: true }) cancelReason: string | null;
  @Column({ name: 'calendar_event_id', type: 'varchar', nullable: true }) calendarEventId: string | null;
  @Column({ name: 'reminder_sent_at', type: 'datetime', precision: 3, nullable: true }) reminderSentAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
