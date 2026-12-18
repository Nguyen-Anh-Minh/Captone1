import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type AuthTokenPurpose = 'EMAIL_VERIFY' | 'PASSWORD_RESET';

/** One-time link token (ST-22 / ST-23). Only the SHA-256 hash is stored. */
@Entity('auth_tokens')
export class AuthToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ type: 'varchar' }) purpose: AuthTokenPurpose;
  @Column({ name: 'token_hash' }) tokenHash: string;
  /** SHA-256 of the 6-digit code e-mailed with the link (migration 0044); null for tokens issued before it. */
  @Column({ name: 'code_hash', type: 'char', length: 64, nullable: true }) codeHash: string | null;
  @Column({ name: 'code_expires_at', type: 'datetime', precision: 3, nullable: true }) codeExpiresAt: Date | null;
  @Column({ type: 'tinyint', unsigned: true, default: 0 }) attempts: number;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 }) expiresAt: Date;
  @Column({ name: 'used_at', type: 'datetime', precision: 3, nullable: true }) usedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
