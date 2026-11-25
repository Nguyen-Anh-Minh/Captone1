import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Job levels beyond student roles (BUSINESS_RULES §jobs): job_type also accepts JUNIOR, MIDDLE, SENIOR so the board
 * can list experienced roles next to INTERNSHIP / FRESHER / PART_TIME. Additive: existing rows stay valid.
 * The CHECK constraint from 0001 has a server-generated name, so it is looked up and replaced by a named one.
 */
const OLD = ['INTERNSHIP', 'FRESHER', 'PART_TIME'];
const NEW = [...OLD, 'JUNIOR', 'MIDDLE', 'SENIOR'];
const list = (values: string[]) => values.map((v) => `'${v}'`).join(',');

export class JobLevels1794000000022 implements MigrationInterface {
  name = 'JobLevels1794000000022';

  async up(q: QueryRunner): Promise<void> {
    await this.dropJobTypeCheck(q);
    await q.query(`ALTER TABLE job_postings ADD CONSTRAINT ck_job_postings_job_type CHECK (job_type IN (${list(NEW)}))`);
  }

  async down(q: QueryRunner): Promise<void> {
    const [{ n }] = await q.query(`SELECT COUNT(*) AS n FROM job_postings WHERE job_type IN ('JUNIOR','MIDDLE','SENIOR')`);
    if (Number(n) > 0) {
      throw new Error(`0022 down: ${n} job(s) use JUNIOR/MIDDLE/SENIOR. Change or remove them first (0023 down removes the demo ones).`);
    }
    await this.dropJobTypeCheck(q);
    await q.query(`ALTER TABLE job_postings ADD CONSTRAINT ck_job_postings_job_type CHECK (job_type IN (${list(OLD)}))`);
  }

  private async dropJobTypeCheck(q: QueryRunner): Promise<void> {
    const rows: { name: string }[] = await q.query(
      `SELECT cc.CONSTRAINT_NAME AS name
         FROM information_schema.CHECK_CONSTRAINTS cc
         JOIN information_schema.TABLE_CONSTRAINTS tc
           ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
        WHERE cc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = 'job_postings' AND cc.CHECK_CLAUSE LIKE '%job_type%'`,
    );
    for (const { name } of rows) await q.query(`ALTER TABLE job_postings DROP CHECK \`${name}\``);
  }
}
