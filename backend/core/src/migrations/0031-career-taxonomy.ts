import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Universal career taxonomy (docs/UNIVERSAL_CAREER_TAXONOMY.md). Additive only; no existing row is removed.
 *
 * - industries: the sector names that were only strings (skills.sector, job_field_sectors.sector, ADR-0008) become
 *   rows Admin can manage. `requires_content_review` = AI content (question banks) of this industry is not served
 *   before a person reviews it (MASTER PROMPT ADDENDUM §13). Existing names keep working: FKs cascade a rename.
 * - career_nodes: one self-referencing tree (loops are refused by KnowledgeService: MySQL forbids a CHECK on the
 *   auto-increment id) under an industry: DOMAIN → SPECIALIZATION → JOB_FAMILY → JOB_ROLE.
 *   A new level or a new industry is data, not schema. `aliases` = Vietnamese / English names used by HR search.
 * - skill_career_nodes: a skill belongs to many nodes (Excel: accounting, HR, marketing, data analysis) without being
 *   duplicated per industry.
 * - source / reviewed_at on skills, aliases and relations: SEED (shipped), CURATED_AI (written with AI help, used at
 *   once, flagged for Admin review), ADMIN.
 * - knowledge_audit_logs: who changed which knowledge row, before/after (version history + audit log, §14).
 * - knowledge_proposals: unknown terms + the closest known skill, waiting for Admin (§6 steps 6–8).
 * - AI read contract (ADR-0003): v_ai_career_nodes, v_ai_skill_career_nodes.
 */
export class CareerTaxonomy1794000000031 implements MigrationInterface {
  name = 'CareerTaxonomy1794000000031';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE industries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      name_en VARCHAR(100) NULL,
      requires_content_review TINYINT(1) NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      display_order SMALLINT NOT NULL DEFAULT 0,
      source VARCHAR(12) NOT NULL DEFAULT 'SEED',
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_industries_name (name),
      CONSTRAINT ck_industries_source CHECK (source IN ('SEED','CURATED_AI','ADMIN'))
    ) ENGINE=InnoDB`); // collation = database default, like skills.sector (FK below)

    await q.query(`CREATE TABLE career_nodes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      industry_id INT NOT NULL,
      parent_id INT NULL,
      kind VARCHAR(16) NOT NULL,
      name VARCHAR(150) NOT NULL,
      name_en VARCHAR(150) NULL,
      aliases JSON NULL,
      description VARCHAR(500) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      source VARCHAR(12) NOT NULL DEFAULT 'SEED',
      reviewed_at DATETIME(3) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_career_nodes_industry_kind_name (industry_id, kind, name),
      KEY ix_career_nodes_parent (parent_id),
      CONSTRAINT ck_career_nodes_kind CHECK (kind IN ('DOMAIN','SPECIALIZATION','JOB_FAMILY','JOB_ROLE')),
      CONSTRAINT ck_career_nodes_source CHECK (source IN ('SEED','CURATED_AI','ADMIN')),
      CONSTRAINT fk_career_nodes_industry FOREIGN KEY (industry_id) REFERENCES industries(id),
      CONSTRAINT fk_career_nodes_parent FOREIGN KEY (parent_id) REFERENCES career_nodes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);

    await q.query(`CREATE TABLE skill_career_nodes (
      skill_id INT NOT NULL,
      node_id INT NOT NULL,
      source VARCHAR(12) NOT NULL DEFAULT 'SEED',
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (skill_id, node_id),
      KEY ix_skill_career_nodes_node (node_id),
      CONSTRAINT ck_skill_career_nodes_source CHECK (source IN ('SEED','CURATED_AI','ADMIN')),
      CONSTRAINT fk_skill_career_nodes_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
      CONSTRAINT fk_skill_career_nodes_node FOREIGN KEY (node_id) REFERENCES career_nodes(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);

    await q.query(`CREATE TABLE knowledge_audit_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      entity VARCHAR(30) NOT NULL,
      entity_id VARCHAR(64) NOT NULL,
      action VARCHAR(16) NOT NULL,
      before_data JSON NULL,
      after_data JSON NULL,
      actor_id CHAR(36) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      KEY ix_knowledge_audit_logs_entity (entity, entity_id, id),
      CONSTRAINT ck_knowledge_audit_logs_action CHECK (action IN ('CREATE','UPDATE','DELETE','APPROVE','IMPORT','MERGE'))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);

    // Terms the dictionary does not know yet (JD analysis "unmatched", Admin input), with the closest known skill / node
    // found by the semantic step (§6). Nothing is used by matching until Admin approves it.
    await q.query(`CREATE TABLE knowledge_proposals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kind VARCHAR(10) NOT NULL,
      term VARCHAR(160) NOT NULL,
      suggested_skill_id INT NULL,
      related_skill_id INT NULL,
      relation VARCHAR(12) NULL,
      industry VARCHAR(100) NULL,
      evidence VARCHAR(500) NULL,
      occurrences INT NOT NULL DEFAULT 1,
      origin VARCHAR(16) NOT NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'PENDING',
      decided_by CHAR(36) NULL,
      decided_at DATETIME(3) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY ux_knowledge_proposals_kind_term (kind, term),
      KEY ix_knowledge_proposals_status (status, occurrences),
      CONSTRAINT ck_knowledge_proposals_kind CHECK (kind IN ('SKILL','ALIAS','RELATION')),
      CONSTRAINT ck_knowledge_proposals_origin CHECK (origin IN ('JD_ANALYSIS','CV_PARSE','HR_SEARCH','ADMIN')),
      CONSTRAINT ck_knowledge_proposals_status CHECK (status IN ('PENDING','APPROVED','REJECTED')),
      CONSTRAINT fk_knowledge_proposals_suggested FOREIGN KEY (suggested_skill_id) REFERENCES skills(id) ON DELETE SET NULL,
      CONSTRAINT fk_knowledge_proposals_related FOREIGN KEY (related_skill_id) REFERENCES skills(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);

    // Provenance of dictionary rows (existing rows = SEED).
    await q.query(`ALTER TABLE skills
      ADD COLUMN source VARCHAR(12) NOT NULL DEFAULT 'SEED',
      ADD COLUMN reviewed_at DATETIME(3) NULL,
      ADD CONSTRAINT ck_skills_source CHECK (source IN ('SEED','CURATED_AI','ADMIN'))`);
    await q.query(`ALTER TABLE skill_aliases ADD COLUMN reviewed_at DATETIME(3) NULL`);
    await q.query(`ALTER TABLE skill_relations ADD COLUMN reviewed_at DATETIME(3) NULL`);
    await this.replaceCheck(q, 'skill_aliases', 'source', "('SEED','ADMIN','AUTO','CURATED_AI')", 'ck_skill_aliases_source');
    await this.replaceCheck(q, 'skill_relations', 'source', "('SEED','ADMIN','CURATED_AI')", 'ck_skill_relations_source');

    // Sector strings become industries; a rename cascades to skills and job fields.
    await q.query(`INSERT INTO industries (name, display_order)
      SELECT name, ROW_NUMBER() OVER (ORDER BY MAX(n) DESC, name) FROM (
        SELECT sector AS name, COUNT(*) AS n FROM skills WHERE sector IS NOT NULL GROUP BY sector
        UNION ALL SELECT DISTINCT sector, 0 FROM job_field_sectors) s
      GROUP BY name`);
    await q.query(`ALTER TABLE skills ADD CONSTRAINT fk_skills_industry FOREIGN KEY (sector) REFERENCES industries(name) ON UPDATE CASCADE`);
    await q.query(`ALTER TABLE job_field_sectors ADD CONSTRAINT fk_job_field_sectors_industry
      FOREIGN KEY (sector) REFERENCES industries(name) ON UPDATE CASCADE`);

    await q.query(`CREATE OR REPLACE VIEW v_ai_career_nodes AS
      SELECT n.id, n.parent_id, n.kind, n.name, n.name_en, n.aliases, i.name AS industry
      FROM career_nodes n JOIN industries i ON i.id = n.industry_id WHERE n.is_active = 1 AND i.is_active = 1`);
    await q.query(`CREATE OR REPLACE VIEW v_ai_skill_career_nodes AS
      SELECT sc.skill_id, sc.node_id FROM skill_career_nodes sc JOIN career_nodes n ON n.id = sc.node_id WHERE n.is_active = 1`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP VIEW IF EXISTS v_ai_skill_career_nodes');
    await q.query('DROP VIEW IF EXISTS v_ai_career_nodes');
    await q.query('ALTER TABLE job_field_sectors DROP FOREIGN KEY fk_job_field_sectors_industry');
    await q.query('ALTER TABLE skills DROP FOREIGN KEY fk_skills_industry');
    await this.replaceCheck(q, 'skill_relations', 'source', "('SEED','ADMIN')", 'ck_skill_relations_source');
    await this.replaceCheck(q, 'skill_aliases', 'source', "('SEED','ADMIN','AUTO')", 'ck_skill_aliases_source');
    await q.query('ALTER TABLE skill_relations DROP COLUMN reviewed_at');
    await q.query('ALTER TABLE skill_aliases DROP COLUMN reviewed_at');
    await q.query('ALTER TABLE skills DROP CHECK ck_skills_source, DROP COLUMN reviewed_at, DROP COLUMN source');
    await q.query('DROP TABLE IF EXISTS knowledge_proposals');
    await q.query('DROP TABLE IF EXISTS knowledge_audit_logs');
    await q.query('DROP TABLE IF EXISTS skill_career_nodes');
    await q.query('DROP TABLE IF EXISTS career_nodes');
    await q.query('DROP TABLE IF EXISTS industries');
  }

  /** The original CHECKs were declared inline (auto-named): find them by their clause, then add a named one. */
  private async replaceCheck(q: QueryRunner, table: string, column: string, values: string, name: string) {
    const rows: { name: string }[] = await q.query(
      `SELECT cc.CONSTRAINT_NAME AS name FROM information_schema.CHECK_CONSTRAINTS cc
       JOIN information_schema.TABLE_CONSTRAINTS tc
         ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
       WHERE cc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = ? AND tc.CONSTRAINT_TYPE = 'CHECK'
         AND cc.CHECK_CLAUSE LIKE ?`, [table, `%\`${column}\`%`]);
    for (const r of rows) await q.query(`ALTER TABLE ${table} DROP CHECK \`${r.name}\``);
    await q.query(`ALTER TABLE ${table} ADD CONSTRAINT ${name} CHECK (${column} IN ${values})`);
  }
}
