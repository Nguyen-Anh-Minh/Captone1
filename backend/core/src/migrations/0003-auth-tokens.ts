import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ST-22 email verification (and later ST-23 password reset): `users.email_verified_at` + `auth_tokens`
 * (DATABASE_CONVENTIONS table #3). Only the SHA-256 of a token is stored.
 * Existing accounts are marked verified so turning verification on does not lock them out.
 */
export class AuthTokens1793232000002 implements MigrationInterface {
  name = 'AuthTokens1793232000002';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE users ADD COLUMN email_verified_at DATETIME(3) NULL AFTER status`);
    await q.query(`UPDATE users SET email_verified_at = created_at`);
    await q.query(`CREATE TABLE auth_tokens (
      id CHAR(36) PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('EMAIL_VERIFY','PASSWORD_RESET')),
      token_hash CHAR(64) NOT NULL,
      expires_at DATETIME(3) NOT NULL,
      used_at DATETIME(3),
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_auth_tokens_token_hash (token_hash),
      INDEX ix_auth_tokens_user_purpose (user_id, purpose),
      CONSTRAINT fk_auth_tokens_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS auth_tokens`);
    await q.query(`ALTER TABLE users DROP COLUMN email_verified_at`);
  }
}
