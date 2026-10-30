import { CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('bookmarks')
export class Bookmark {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'job_id', type: 'uuid' }) jobId: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
