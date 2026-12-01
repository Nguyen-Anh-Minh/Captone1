import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Admin company management (MASTER PROMPT §22.5). Additive only.
 * - suspended_at / suspension_reason: an Admin suspended a company. Its open jobs are closed (their previous status is
 *   kept in admin_audit_logs so lifting the suspension restores them) and its HR cannot create or edit jobs.
 * - info_requested_at / info_request_note: the Admin asked the company for more information; cleared when HR saves the
 *   company profile again.
 */
export class AdminCompanyModeration1794000000034 implements MigrationInterface {
  name = 'AdminCompanyModeration1794000000034';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE companies
      ADD COLUMN suspended_at DATETIME(3) NULL,
      ADD COLUMN suspension_reason VARCHAR(500) NULL,
      ADD COLUMN info_requested_at DATETIME(3) NULL,
      ADD COLUMN info_request_note VARCHAR(500) NULL,
      ADD INDEX ix_companies_suspended_at (suspended_at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE companies
      DROP INDEX ix_companies_suspended_at,
      DROP COLUMN info_request_note,
      DROP COLUMN info_requested_at,
      DROP COLUMN suspension_reason,
      DROP COLUMN suspended_at`);
  }
}
