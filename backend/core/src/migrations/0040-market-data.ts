import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Real job-market data (OBJ-09 Trend Intelligence, OBJ-10 Future Skill Demand). Additive only, with a down.
 *  - job_postings.origin: PLATFORM (posted by an HR account on SCIP) or DATASET (a real posting imported from a public
 *    dataset, shown read-only with its source; nobody applies to it on SCIP). source_name / source_ref / source_url keep
 *    the attribution and make an import idempotent.
 *  - market_datasets: one row per imported public dataset (name, licence, link, period, row count).
 *  - market_postings + market_posting_skills: the dated postings used only for aggregate statistics (skill demand by
 *    month). Titles/companies are not shown on SCIP; only counts leave this table.
 *  - v_ai_market_skill_day / v_ai_market_day_totals: AI read contract (ADR-0003) for the trend and forecast engine.
 */
export class MarketData1794000000040 implements MigrationInterface {
  name = 'MarketData1794000000040';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE job_postings
      ADD COLUMN origin VARCHAR(16) NOT NULL DEFAULT 'PLATFORM',
      ADD COLUMN source_name VARCHAR(120) NULL,
      ADD COLUMN source_ref VARCHAR(160) NULL,
      ADD COLUMN source_url VARCHAR(500) NULL,
      ADD CONSTRAINT chk_job_postings_origin CHECK (origin IN ('PLATFORM','DATASET')),
      ADD UNIQUE INDEX uq_job_postings_source (source_name, source_ref),
      ADD INDEX ix_job_postings_origin (origin)`);

    await q.query(`CREATE TABLE market_datasets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(40) NOT NULL,
      name VARCHAR(200) NOT NULL,
      kind VARCHAR(16) NOT NULL,
      source_url VARCHAR(500) NULL,
      license VARCHAR(80) NULL,
      period_start DATE NULL,
      period_end DATE NULL,
      row_count INT NOT NULL DEFAULT 0,
      note TEXT NULL,
      imported_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE INDEX uq_market_datasets_code (code),
      CONSTRAINT chk_market_datasets_kind CHECK (kind IN ('POSTINGS','SIGNALS'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`CREATE TABLE market_postings (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      dataset_id INT NOT NULL,
      source_ref VARCHAR(160) NOT NULL,
      title VARCHAR(300) NOT NULL,
      category VARCHAR(160) NULL,
      location VARCHAR(160) NULL,
      level VARCHAR(80) NULL,
      posted_on DATE NULL,
      posted_month DATE NULL,
      salary_min INT UNSIGNED NULL,
      salary_max INT UNSIGNED NULL,
      UNIQUE INDEX uq_market_postings_ref (dataset_id, source_ref),
      INDEX ix_market_postings_month (posted_month),
      INDEX ix_market_postings_day (posted_on),
      CONSTRAINT fk_market_postings_dataset FOREIGN KEY (dataset_id) REFERENCES market_datasets(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`CREATE TABLE market_posting_skills (
      posting_id BIGINT NOT NULL,
      raw_skill VARCHAR(120) NOT NULL,
      skill_id INT NULL,
      PRIMARY KEY (posting_id, raw_skill),
      INDEX ix_market_posting_skills_skill (skill_id),
      CONSTRAINT fk_market_posting_skills_posting FOREIGN KEY (posting_id) REFERENCES market_postings(id) ON DELETE CASCADE,
      CONSTRAINT fk_market_posting_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    // Skill demand by posting day: postings that mention the skill. The AI Service buckets days into weeks or months
    // depending on how long the data spans. Unmatched raw skills keep their own (lower-cased) name so a new technology
    // missing from the dictionary still shows up.
    await q.query(`CREATE VIEW v_ai_market_skill_day AS
      SELECT mp.posted_on AS day, COALESCE(s.canonical_name, LOWER(mps.raw_skill)) AS skill,
             s.sector AS sector, (s.id IS NOT NULL) AS in_dictionary, COUNT(DISTINCT mp.id) AS postings
      FROM market_postings mp
      JOIN market_posting_skills mps ON mps.posting_id = mp.id
      LEFT JOIN skills s ON s.id = mps.skill_id
      WHERE mp.posted_on IS NOT NULL
      GROUP BY mp.posted_on, COALESCE(s.canonical_name, LOWER(mps.raw_skill)), s.sector, (s.id IS NOT NULL)`);
    await q.query(`CREATE VIEW v_ai_market_day_totals AS
      SELECT posted_on AS day, COUNT(*) AS postings
      FROM market_postings WHERE posted_on IS NOT NULL GROUP BY posted_on`);
    await q.query(`CREATE VIEW v_ai_market_datasets AS
      SELECT id, code, name, kind, source_url, license, period_start, period_end, row_count, imported_at FROM market_datasets`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP VIEW IF EXISTS v_ai_market_datasets');
    await q.query('DROP VIEW IF EXISTS v_ai_market_day_totals');
    await q.query('DROP VIEW IF EXISTS v_ai_market_skill_day');
    await q.query('DROP TABLE IF EXISTS market_posting_skills');
    await q.query('DROP TABLE IF EXISTS market_postings');
    await q.query('DROP TABLE IF EXISTS market_datasets');
    await q.query(`ALTER TABLE job_postings
      DROP INDEX ix_job_postings_origin,
      DROP INDEX uq_job_postings_source,
      DROP CHECK chk_job_postings_origin,
      DROP COLUMN source_url,
      DROP COLUMN source_ref,
      DROP COLUMN source_name,
      DROP COLUMN origin`);
  }
}
