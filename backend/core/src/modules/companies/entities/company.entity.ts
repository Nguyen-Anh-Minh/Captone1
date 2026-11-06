import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type CompanyVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'owner_user_id', type: 'uuid' }) ownerUserId: string;
  @Column() name: string;
  @Column({ type: 'varchar', nullable: true }) industry: string | null;
  @Column({ name: 'size_range', type: 'varchar', nullable: true }) sizeRange: string | null;
  @Column({ type: 'varchar', nullable: true }) location: string | null;
  @Column({ type: 'varchar', nullable: true }) website: string | null;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ name: 'logo_url', type: 'varchar', nullable: true }) logoUrl: string | null;
  @Column({ name: 'verification_status' }) verificationStatus: CompanyVerificationStatus;
  @Column({ name: 'verified_at', type: 'datetime', precision: 3, nullable: true }) verifiedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
