import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Real e-mail + OTP (2026-12): every e-mail sent for verification or password reset now carries a 6-digit code next
 * to the link. auth_tokens gets the code's hash, its own short expiry and a failed-attempt counter (5 tries).
 * Demo accounts (@*.sscip.local, a domain that never receives mail) are marked verified so that
 * REQUIRE_EMAIL_VERIFICATION=true does not lock them out. Additive; down drops the three columns (the verified mark
 * of demo accounts is kept: it is data, not schema, and harmless).
 */
export class AuthEmailCodes1794000000044 implements MigrationInterface {
  name = 'AuthEmailCodes1794000000044';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE auth_tokens
      ADD COLUMN code_hash CHAR(64) NULL AFTER token_hash,
      ADD COLUMN code_expires_at DATETIME(3) NULL AFTER code_hash,
      ADD COLUMN attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER code_expires_at`);
    await q.query(`UPDATE users SET email_verified_at = created_at
                    WHERE email_verified_at IS NULL AND (email LIKE '%@sscip.local' OR email LIKE '%.sscip.local')`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE auth_tokens DROP COLUMN attempts, DROP COLUMN code_expires_at, DROP COLUMN code_hash');
  }
}
