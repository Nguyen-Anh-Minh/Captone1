import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Several HR accounts per company (until now: only the account that registered it). Additive only.
 * - company_members: one row per HR account of a company; an account belongs to at most one company (PK user_id).
 *   OWNER = the account that registered the company (companies.owner_user_id stays the source of that fact);
 *   MEMBER = a colleague the owner invited.
 * - Existing companies get their owner as OWNER, so every HR feature keeps working unchanged after the migration.
 */
export class CompanyMembers1794000000038 implements MigrationInterface {
  name = 'CompanyMembers1794000000038';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE company_members (
      user_id CHAR(36) NOT NULL PRIMARY KEY,
      company_id CHAR(36) NOT NULL,
      role VARCHAR(10) NOT NULL CHECK (role IN ('OWNER','MEMBER')),
      invited_by CHAR(36) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX ix_company_members_company (company_id),
      CONSTRAINT fk_company_members_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
      CONSTRAINT fk_company_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_company_members_inviter FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL
    )`);
    await q.query(`INSERT INTO company_members (user_id, company_id, role, created_at)
      SELECT owner_user_id, id, 'OWNER', created_at FROM companies`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE company_members');
  }
}
