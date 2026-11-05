import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum RoleCode { STUDENT = 'STUDENT', BUSINESS = 'BUSINESS', ADMIN = 'ADMIN' }
export const ROLE_IDS: Record<RoleCode, number> = { STUDENT: 1, BUSINESS: 2, ADMIN: 3 };
export const roleFromId = (id: number): RoleCode =>
  (Object.keys(ROLE_IDS) as RoleCode[]).find((k) => ROLE_IDS[k] === id)!;

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() email: string;
  @Column({ name: 'password_hash', type: 'varchar', nullable: true, select: false }) passwordHash: string | null;
  @Column({ name: 'google_sub', type: 'varchar', nullable: true }) googleSub: string | null;
  @Column({ name: 'role_id', type: 'smallint' }) roleId: number;
  @Column({ name: 'full_name' }) fullName: string;
  @Column({ type: 'varchar', nullable: true }) phone: string | null;
  @Column() status: 'PENDING' | 'ACTIVE' | 'LOCKED';
  @Column({ name: 'email_verified_at', type: 'datetime', precision: 3, nullable: true }) emailVerifiedAt: Date | null;
  @Column({ name: 'last_login_at', type: 'datetime', precision: 3, nullable: true }) lastLoginAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
