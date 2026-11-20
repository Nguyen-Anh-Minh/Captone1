import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';

// Cv and CvVersion reference each other, so they share one file to avoid a circular import.
@Entity('cvs')
export class Cv {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column() name: string;
  @Column({ name: 'is_default' }) isDefault: boolean;
  @Column({ name: 'deleted_at', type: 'datetime', precision: 3, nullable: true }) deletedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @OneToMany(() => CvVersion, (v) => v.cv) versions: CvVersion[];
}

export type ParseStatus = 'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED';

@Entity('cv_versions')
export class CvVersion {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'cv_id', type: 'uuid' }) cvId: string;
  @ManyToOne(() => Cv, (c) => c.versions) @JoinColumn({ name: 'cv_id' }) cv: Cv;
  @Column({ name: 'version_no' }) versionNo: number;
  @Column({ name: 'storage_key' }) storageKey: string;
  @Column({ name: 'mime_type' }) mimeType: string;
  @Column({ name: 'file_size' }) fileSize: number;
  @Column() checksum: string;
  @Column({ name: 'parse_status' }) parseStatus: ParseStatus;
  @Column({ name: 'parse_error', type: 'varchar', nullable: true }) parseError: string | null;
  @Column({ name: 'parsed_data', type: 'json', nullable: true }) parsedData: unknown;
  @Column({ name: 'ats_score', type: 'smallint', nullable: true }) atsScore: number | null;
  @CreateDateColumn({ name: 'uploaded_at', type: 'datetime', precision: 3 }) uploadedAt: Date;
  @Column({ name: 'parsed_at', type: 'datetime', precision: 3, nullable: true }) parsedAt: Date | null;
  /** File and extracted text deleted after the retention period (S6); the row stays for application history. */
  @Column({ name: 'purged_at', type: 'datetime', precision: 3, nullable: true }) purgedAt: Date | null;
}
