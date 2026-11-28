import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Admin Control Center M1 (MASTER PROMPT §22.4, §22.11). Additive only: no row is changed or removed.
 *
 * - users.deleted_at / deleted_by: soft delete. The row and everything it owns stay (CVs, applications, audit), so an
 *   Admin can restore the account; a soft-deleted account cannot sign in and its sessions stop at the next request.
 * - users.row_version: optimistic concurrency for Admin edits (two Admins changing the same account: the second save
 *   gets 409 instead of silently overwriting the first).
 * - admin_audit_logs: who did what to which target, outcome, request id and a SAFE change summary (no password,
 *   token or CV content). The application has no update/delete path for this table.
 */
export class AdminUsersAudit1794000000033 implements MigrationInterface {
  name = 'AdminUsersAudit1794000000033';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE users
      ADD COLUMN deleted_at DATETIME(3) NULL,
      ADD COLUMN deleted_by CHAR(36) NULL,
      ADD COLUMN row_version INT NOT NULL DEFAULT 1,
      ADD INDEX ix_users_created_at (created_at),
      ADD INDEX ix_users_deleted_at (deleted_at)`);
    await q.query(`CREATE TABLE admin_audit_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      actor_id CHAR(36) NULL,
      actor_role VARCHAR(10) NOT NULL,
      action VARCHAR(40) NOT NULL,
      target_type VARCHAR(20) NOT NULL,
      target_id VARCHAR(64) NULL,
      outcome VARCHAR(10) NOT NULL CHECK (outcome IN ('SUCCESS','DENIED','FAILED')),
      request_id VARCHAR(64) NULL,
      summary JSON NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX ix_admin_audit_created (created_at),
      INDEX ix_admin_audit_target (target_type, target_id, created_at),
      INDEX ix_admin_audit_actor (actor_id, created_at),
      CONSTRAINT fk_admin_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE admin_audit_logs`);
    await q.query(`ALTER TABLE users
      DROP INDEX ix_users_deleted_at,
      DROP INDEX ix_users_created_at,
      DROP COLUMN row_version,
      DROP COLUMN deleted_by,
      DROP COLUMN deleted_at`);
  }
}
