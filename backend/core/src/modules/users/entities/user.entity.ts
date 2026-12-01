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
  /** Soft delete (migration 0033): the account cannot sign in; its data stays so an Admin can restore it. */
  @Column({ name: 'deleted_at', type: 'datetime', precision: 3, nullable: true, select: false }) deletedAt?: Date | null;
  @Column({ name: 'deleted_by', type: 'varchar', nullable: true, select: false }) deletedBy?: string | null;
  /** Optimistic concurrency for Admin edits; bumped by every Admin write. */
  @Column({ name: 'row_version', type: 'int', default: 1, select: false }) rowVersion?: number;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
