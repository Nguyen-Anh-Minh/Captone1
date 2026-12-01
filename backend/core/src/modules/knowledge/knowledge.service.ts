import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  buildTree, createsCycle, findDuplicates, foldKey, NODE_KINDS, parseCsv, RELATION_MEANING, splitList, suggestForTerm, toCsv,
  validParent, type DictionaryEntry, type NodeKind,
} from './domain/knowledge-rules';
import {
  AliasDto, AuditQuery, FieldIndustryDto, ImportDto, IndustryDto, NodeDto, ProposalDecisionDto, RelationDto, RelationQuery,
  ReviewDto, SkillDto, SkillQuery, UpdateIndustryDto, UpdateNodeDto, UpdateRelationDto, UpdateSkillDto,
} from './dto/knowledge.dto';

type Q = Pick<EntityManager, 'query'>;
const num = (v: unknown) => Number(v ?? 0);
const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const parseJson = <T>(v: unknown, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v !== 'string') return v as T;
  try { return JSON.parse(v) as T; } catch { return fallback; }
};
const REVIEW_TABLE = { skill: 'skills', alias: 'skill_aliases', relation: 'skill_relations', node: 'career_nodes' } as const;

/**
 * Admin knowledge management (MASTER PROMPT ADDENDUM §14): industries, the career tree, skills, aliases, relations,
 * review of CURATED_AI rows, unknown-term proposals, duplicates, import/export and an audit log of every change.
 * Matching reads the same tables through the AI read contract, so a change needs no code change (the AI caches the
 * dictionary for 5 minutes and keys match results by an ontology hash).
 */
@Injectable()
export class KnowledgeService {
  constructor(private readonly ds: DataSource) {}

  // ----- overview --------------------------------------------------------------------------------------------------

  async overview() {
    const [industries, unclassifiedFields, pending, proposals] = await Promise.all([
      this.ds.query(`SELECT i.id, i.name, i.name_en AS nameEn, i.requires_content_review AS requiresContentReview,
          i.is_active AS isActive, i.display_order AS displayOrder,
          (SELECT COUNT(*) FROM skills s WHERE s.sector = i.name) AS skills,
          (SELECT COUNT(*) FROM skill_aliases a JOIN skills s ON s.id = a.skill_id WHERE s.sector = i.name) AS aliases,
          (SELECT COUNT(*) FROM skill_relations r JOIN skills s ON s.id = r.skill_id WHERE s.sector = i.name) AS relations,
          (SELECT COUNT(*) FROM career_nodes n WHERE n.industry_id = i.id) AS nodes,
          (SELECT COUNT(*) FROM job_postings j JOIN job_field_sectors f ON f.field = j.field
             WHERE f.sector = i.name AND j.status = 'PUBLISHED') AS openJobs,
          (SELECT COUNT(*) FROM skill_rubrics r JOIN skills s ON s.id = r.skill_id WHERE s.sector = i.name AND r.status = 'ACTIVE') AS activeBanks,
          (SELECT COUNT(*) FROM skill_rubrics r JOIN skills s ON s.id = r.skill_id
             WHERE s.sector = i.name AND r.status = 'DRAFT' AND r.origin = 'AI_GENERATED') AS banksAwaitingReview
        FROM industries i ORDER BY i.display_order, i.name`),
      this.ds.query(`SELECT j.field, COUNT(*) AS jobs FROM job_postings j LEFT JOIN job_field_sectors f ON f.field = j.field
        WHERE f.field IS NULL GROUP BY j.field ORDER BY jobs DESC`),
      this.ds.query(`SELECT
          (SELECT COUNT(*) FROM skills WHERE source = 'CURATED_AI' AND reviewed_at IS NULL) AS skills,
          (SELECT COUNT(*) FROM skill_aliases WHERE source = 'CURATED_AI' AND reviewed_at IS NULL) AS aliases,
          (SELECT COUNT(*) FROM skill_relations WHERE source = 'CURATED_AI' AND reviewed_at IS NULL) AS relations,
          (SELECT COUNT(*) FROM career_nodes WHERE source = 'CURATED_AI' AND reviewed_at IS NULL) AS nodes,
          (SELECT COUNT(*) FROM skills s WHERE s.is_active = 1
             AND NOT EXISTS (SELECT 1 FROM skill_career_nodes sc WHERE sc.skill_id = s.id)) AS unclassifiedSkills`),
      this.ds.query(`SELECT COUNT(*) AS n FROM knowledge_proposals WHERE status = 'PENDING'`),
    ]);
    const p = pending[0] ?? {};
    return {
      industries: industries.map((i: Record<string, unknown>) => ({
        ...i, requiresContentReview: Boolean(num(i.requiresContentReview)), isActive: Boolean(num(i.isActive)),
        skills: num(i.skills), aliases: num(i.aliases), relations: num(i.relations), nodes: num(i.nodes),
        openJobs: num(i.openJobs), activeBanks: num(i.activeBanks), banksAwaitingReview: num(i.banksAwaitingReview),
      })),
      unclassifiedFields: unclassifiedFields.map((f: { field: string; jobs: unknown }) => ({ field: f.field, jobs: num(f.jobs) })),
      pendingReview: {
        skills: num(p.skills), aliases: num(p.aliases), relations: num(p.relations), nodes: num(p.nodes),
        unclassifiedSkills: num(p.unclassifiedSkills),
      },
      pendingProposals: num(proposals[0]?.n),
      relationMeaning: RELATION_MEANING,
    };
  }

  /** Public list for forms (job field picker, filters). */
  async publicIndustries() {
    const rows = await this.ds.query(`SELECT name, name_en AS nameEn FROM industries WHERE is_active = 1 ORDER BY display_order, name`);
    return rows as { name: string; nameEn: string | null }[];
  }

  // ----- industries ------------------------------------------------------------------------------------------------

  async createIndustry(actor: string, dto: IndustryDto) {
    return this.ds.transaction(async (em) => {
      await this.unique(em, 'SELECT id FROM industries WHERE name = ?', [dto.name.trim()], 'Ngành đã tồn tại.');
      const r = await em.query(`INSERT INTO industries (name, name_en, requires_content_review, is_active, display_order, source)
        VALUES (?, ?, ?, ?, ?, 'ADMIN')`,
      [dto.name.trim(), dto.nameEn?.trim() || null, dto.requiresContentReview ? 1 : 0, dto.isActive === false ? 0 : 1, dto.displayOrder ?? 100]);
      await this.audit(em, 'industry', r.insertId, 'CREATE', null, dto, actor);
      return { id: r.insertId };
    });
  }

  async updateIndustry(actor: string, id: number, dto: UpdateIndustryDto) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM industries WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      if (dto.name && dto.name.trim() !== before.name) {
        await this.unique(em, 'SELECT id FROM industries WHERE name = ? AND id <> ?', [dto.name.trim(), id], 'Ngành đã tồn tại.');
      }
      // A rename cascades to skills.sector and job_field_sectors.sector (FK ON UPDATE CASCADE, migration 0031).
      await em.query(`UPDATE industries SET name = COALESCE(?, name), name_en = COALESCE(?, name_en),
        requires_content_review = COALESCE(?, requires_content_review), is_active = COALESCE(?, is_active),
        display_order = COALESCE(?, display_order) WHERE id = ?`,
      [dto.name?.trim() ?? null, dto.nameEn?.trim() ?? null, dto.requiresContentReview == null ? null : Number(dto.requiresContentReview),
        dto.isActive == null ? null : Number(dto.isActive), dto.displayOrder ?? null, id]);
      await this.audit(em, 'industry', id, 'UPDATE', before, dto, actor);
      return { id };
    });
  }

  // ----- career tree -----------------------------------------------------------------------------------------------

  async tree(industryId: number) {
    const rows = await this.ds.query(`SELECT n.id, n.parent_id AS parentId, n.kind, n.name, n.name_en AS nameEn, n.aliases,
        n.description, n.is_active AS isActive, n.source, n.reviewed_at AS reviewedAt,
        (SELECT COUNT(*) FROM skill_career_nodes sc WHERE sc.node_id = n.id) AS skillCount
      FROM career_nodes n WHERE n.industry_id = ?`, [industryId]);
    return buildTree(rows.map((r: Record<string, unknown>) => ({
      ...r, id: num(r.id), parentId: r.parentId == null ? null : num(r.parentId), kind: r.kind as NodeKind, name: String(r.name),
      aliases: parseJson<string[]>(r.aliases, []), isActive: Boolean(num(r.isActive)), skillCount: num(r.skillCount),
    })));
  }

  async nodeSkills(nodeId: number) {
    return this.ds.query(`SELECT s.id, s.canonical_name AS name, s.category, s.sector AS industry FROM skill_career_nodes sc
      JOIN skills s ON s.id = sc.skill_id WHERE sc.node_id = ? ORDER BY s.canonical_name`, [nodeId]);
  }

  async createNode(actor: string, dto: NodeDto) {
    return this.ds.transaction(async (em) => {
      await this.checkParent(em, dto.industryId, dto.kind, dto.parentId ?? null, null);
      await this.unique(em, 'SELECT id FROM career_nodes WHERE industry_id = ? AND kind = ? AND name = ?',
        [dto.industryId, dto.kind, dto.name.trim()], 'Nút cùng tên và cấp đã có trong ngành này.');
      const r = await em.query(`INSERT INTO career_nodes (industry_id, parent_id, kind, name, name_en, aliases, description, source, reviewed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'ADMIN', CURRENT_TIMESTAMP(3))`,
      [dto.industryId, dto.parentId ?? null, dto.kind, dto.name.trim(), dto.nameEn?.trim() || null,
        JSON.stringify(splitList((dto.aliases ?? []).join('|'))), dto.description?.trim() || null]);
      await this.audit(em, 'career_node', r.insertId, 'CREATE', null, dto, actor);
      return { id: r.insertId };
    });
  }

  async updateNode(actor: string, id: number, dto: UpdateNodeDto) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM career_nodes WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      const kind = (dto.kind ?? before.kind) as NodeKind;
      const parentId = dto.parentId !== undefined ? dto.parentId : before.parent_id;
      await this.checkParent(em, before.industry_id, kind, parentId, id);
      await em.query(`UPDATE career_nodes SET parent_id = ?, kind = ?, name = COALESCE(?, name), name_en = COALESCE(?, name_en),
        aliases = COALESCE(?, aliases), description = COALESCE(?, description), is_active = COALESCE(?, is_active),
        source = IF(source = 'SEED', source, 'ADMIN'), reviewed_at = CURRENT_TIMESTAMP(3) WHERE id = ?`,
      [parentId, kind, dto.name?.trim() ?? null, dto.nameEn?.trim() ?? null,
        dto.aliases ? JSON.stringify(splitList(dto.aliases.join('|'))) : null, dto.description?.trim() ?? null,
        dto.isActive == null ? null : Number(dto.isActive), id]);
      await this.audit(em, 'career_node', id, 'UPDATE', before, dto, actor);
      return { id };
    });
  }

  /** Only a node without children; its skill links go with it (skills themselves stay). */
  async deleteNode(actor: string, id: number) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM career_nodes WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      const [{ n }] = await em.query('SELECT COUNT(*) AS n FROM career_nodes WHERE parent_id = ?', [id]);
      if (num(n) > 0) throw new ConflictException('Nút còn nút con: chuyển hoặc xoá nút con trước.');
      const skills = await em.query('SELECT skill_id FROM skill_career_nodes WHERE node_id = ?', [id]);
      await em.query('DELETE FROM career_nodes WHERE id = ?', [id]);
      await this.audit(em, 'career_node', id, 'DELETE', { ...before, skillIds: skills.map((s: { skill_id: number }) => s.skill_id) }, null, actor);
      return { id, deleted: true };
    });
  }

  async setNodeSkills(actor: string, id: number, skillIds: number[]) {
    return this.ds.transaction(async (em) => {
      const [node] = await em.query('SELECT id FROM career_nodes WHERE id = ?', [id]);
      if (!node) throw new NotFoundException();
      const before = (await em.query('SELECT skill_id FROM skill_career_nodes WHERE node_id = ?', [id])).map((r: { skill_id: number }) => num(r.skill_id));
      const want = [...new Set(skillIds)];
      if (want.length) {
        const found = await em.query(`SELECT id FROM skills WHERE id IN (${want.map(() => '?').join(',')})`, want);
        if (found.length !== want.length) throw new BadRequestException('Có kỹ năng không tồn tại.');
      }
      await em.query('DELETE FROM skill_career_nodes WHERE node_id = ?', [id]);
      for (const sid of want) await em.query(`INSERT INTO skill_career_nodes (skill_id, node_id, source) VALUES (?, ?, 'ADMIN')`, [sid, id]);
      await this.audit(em, 'career_node', id, 'UPDATE', { skillIds: before }, { skillIds: want }, actor);
      return { id, skillIds: want };
    });
  }

  // ----- skills ----------------------------------------------------------------------------------------------------

  async skills(q: SkillQuery) {
    const where: string[] = [];
    const args: unknown[] = [];
    if (q.q?.trim()) {
      where.push(`(s.canonical_name LIKE ? OR EXISTS (SELECT 1 FROM skill_aliases a WHERE a.skill_id = s.id AND a.alias LIKE ?))`);
      args.push(like(q.q.trim()), like(q.q.trim()));
    }
    if (q.industry === 'none') where.push('s.sector IS NULL');
    else if (q.industry) { where.push('s.sector = ?'); args.push(q.industry); }
    if (q.source) { where.push('s.source = ?'); args.push(q.source); }
    if (q.filter === 'unreviewed') where.push(`s.source = 'CURATED_AI' AND s.reviewed_at IS NULL`);
    if (q.filter === 'unclassified') where.push('NOT EXISTS (SELECT 1 FROM skill_career_nodes sc WHERE sc.skill_id = s.id)');
    if (q.filter === 'inactive') where.push('s.is_active = 0');
    const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const size = q.size ?? 50;
    const page = q.page ?? 1;
    const [rows, [{ n }]] = await Promise.all([
      this.ds.query(`SELECT s.id, s.canonical_name AS name, s.category, s.sector AS industry, s.is_active AS isActive, s.source,
          s.reviewed_at AS reviewedAt,
          (SELECT COUNT(*) FROM skill_relations r WHERE r.skill_id = s.id OR r.related_skill_id = s.id) AS relationCount,
          (SELECT COUNT(*) FROM job_skills js WHERE js.skill_id = s.id) AS jobCount
        FROM skills s ${sql} ORDER BY s.canonical_name LIMIT ? OFFSET ?`, [...args, size, (page - 1) * size]),
      this.ds.query(`SELECT COUNT(*) AS n FROM skills s ${sql}`, args),
    ]);
    const ids = rows.map((r: { id: number }) => r.id);
    const [aliases, nodes] = ids.length ? await Promise.all([
      this.ds.query(`SELECT id, skill_id AS skillId, alias, source, reviewed_at AS reviewedAt FROM skill_aliases
        WHERE skill_id IN (${ids.map(() => '?').join(',')}) ORDER BY alias`, ids),
      this.ds.query(`SELECT sc.skill_id AS skillId, n.id, n.kind, n.name, i.name AS industry FROM skill_career_nodes sc
        JOIN career_nodes n ON n.id = sc.node_id JOIN industries i ON i.id = n.industry_id
        WHERE sc.skill_id IN (${ids.map(() => '?').join(',')}) ORDER BY i.display_order, n.name`, ids),
    ]) : [[], []];
    return {
      items: rows.map((r: Record<string, unknown>) => ({
        ...r, isActive: Boolean(num(r.isActive)), relationCount: num(r.relationCount), jobCount: num(r.jobCount),
        aliases: aliases.filter((a: { skillId: number }) => a.skillId === r.id),
        nodes: nodes.filter((x: { skillId: number }) => x.skillId === r.id),
      })),
      total: num(n), page, size,
    };
  }

  async createSkill(actor: string, dto: SkillDto) {
    return this.ds.transaction(async (em) => {
      await this.assertTermFree(em, dto.name, null);
      await this.industryExists(em, dto.industry ?? null);
      const r = await em.query(`INSERT INTO skills (canonical_name, category, sector, is_active, source, reviewed_at)
        VALUES (?, ?, ?, 1, 'ADMIN', CURRENT_TIMESTAMP(3))`, [dto.name.trim(), dto.category ?? 'Domain', dto.industry ?? null]);
      const id = r.insertId as number;
      for (const a of splitList((dto.aliases ?? []).join('|'))) await this.insertAlias(em, id, a, 'ADMIN');
      for (const nid of dto.nodeIds ?? []) await em.query(`INSERT IGNORE INTO skill_career_nodes (skill_id, node_id, source) VALUES (?, ?, 'ADMIN')`, [id, nid]);
      await this.audit(em, 'skill', id, 'CREATE', null, dto, actor);
      return { id };
    });
  }

  async updateSkill(actor: string, id: number, dto: UpdateSkillDto) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM skills WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      if (dto.name && foldKey(dto.name) !== foldKey(before.canonical_name)) await this.assertTermFree(em, dto.name, id);
      if (dto.industry !== undefined) await this.industryExists(em, dto.industry);
      await em.query(`UPDATE skills SET canonical_name = COALESCE(?, canonical_name), category = COALESCE(?, category),
        sector = IF(?, ?, sector), is_active = COALESCE(?, is_active), reviewed_at = CURRENT_TIMESTAMP(3) WHERE id = ?`,
      [dto.name?.trim() ?? null, dto.category ?? null, dto.industry !== undefined ? 1 : 0, dto.industry ?? null,
        dto.isActive == null ? null : Number(dto.isActive), id]);
      if (dto.nodeIds) {
        await em.query('DELETE FROM skill_career_nodes WHERE skill_id = ?', [id]);
        for (const nid of new Set(dto.nodeIds)) await em.query(`INSERT INTO skill_career_nodes (skill_id, node_id, source) VALUES (?, ?, 'ADMIN')`, [id, nid]);
      }
      await this.audit(em, 'skill', id, 'UPDATE', before, dto, actor);
      return { id };
    });
  }

  async addAlias(actor: string, skillId: number, dto: AliasDto) {
    return this.ds.transaction(async (em) => {
      const [skill] = await em.query('SELECT id FROM skills WHERE id = ?', [skillId]);
      if (!skill) throw new NotFoundException();
      await this.assertTermFree(em, dto.alias, skillId);
      const id = await this.insertAlias(em, skillId, dto.alias.trim(), 'ADMIN');
      await this.audit(em, 'skill_alias', id, 'CREATE', null, { skillId, alias: dto.alias.trim() }, actor);
      return { id };
    });
  }

  async deleteAlias(actor: string, id: number) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM skill_aliases WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      await em.query('DELETE FROM skill_aliases WHERE id = ?', [id]);
      await this.audit(em, 'skill_alias', id, 'DELETE', before, null, actor);
      return { id, deleted: true };
    });
  }

  // ----- relations -------------------------------------------------------------------------------------------------

  async relations(q: RelationQuery) {
    const where: string[] = [];
    const args: unknown[] = [];
    if (q.skillId) { where.push('(r.skill_id = ? OR r.related_skill_id = ?)'); args.push(q.skillId, q.skillId); }
    if (q.q?.trim()) { where.push('(a.canonical_name LIKE ? OR b.canonical_name LIKE ?)'); args.push(like(q.q.trim()), like(q.q.trim())); }
    if (q.filter === 'unreviewed') where.push(`r.source = 'CURATED_AI' AND r.reviewed_at IS NULL`);
    if (q.filter === 'cross-industry') where.push('NOT (a.sector <=> b.sector)');
    const rows = await this.ds.query(`SELECT r.id, r.relation, r.weight, r.source, r.reviewed_at AS reviewedAt,
        a.id AS fromId, a.canonical_name AS fromName, a.sector AS fromIndustry,
        b.id AS toId, b.canonical_name AS toName, b.sector AS toIndustry
      FROM skill_relations r JOIN skills a ON a.id = r.skill_id JOIN skills b ON b.id = r.related_skill_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY a.canonical_name, r.relation, b.canonical_name LIMIT 500`, args);
    return rows.map((r: Record<string, unknown>) => ({
      ...r, weight: Number(r.weight), crossIndustry: r.fromIndustry !== r.toIndustry,
      meaning: RELATION_MEANING[r.relation as keyof typeof RELATION_MEANING],
    }));
  }

  async createRelation(actor: string, dto: RelationDto) {
    if (dto.skillId === dto.relatedSkillId) throw new BadRequestException('Không thể tạo quan hệ của kỹ năng với chính nó.');
    return this.ds.transaction(async (em) => {
      const found = await em.query('SELECT id FROM skills WHERE id IN (?, ?)', [dto.skillId, dto.relatedSkillId]);
      if (found.length !== 2) throw new BadRequestException('Kỹ năng không tồn tại.');
      const reverse = dto.relation === 'SIMILAR'
        ? await em.query(`SELECT id FROM skill_relations WHERE skill_id = ? AND related_skill_id = ? AND relation = 'SIMILAR'`, [dto.relatedSkillId, dto.skillId])
        : [];
      await this.unique(em, 'SELECT id FROM skill_relations WHERE skill_id = ? AND related_skill_id = ? AND relation = ?',
        [dto.skillId, dto.relatedSkillId, dto.relation], 'Quan hệ đã tồn tại.');
      if (reverse.length) throw new ConflictException('Quan hệ tương đương (chiều ngược lại) đã tồn tại.');
      const r = await em.query(`INSERT INTO skill_relations (skill_id, related_skill_id, relation, weight, source, reviewed_at)
        VALUES (?, ?, ?, ?, 'ADMIN', CURRENT_TIMESTAMP(3))`, [dto.skillId, dto.relatedSkillId, dto.relation, dto.weight]);
      await this.audit(em, 'skill_relation', r.insertId, 'CREATE', null, dto, actor);
      return { id: r.insertId };
    });
  }

  async updateRelation(actor: string, id: number, dto: UpdateRelationDto) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM skill_relations WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      await em.query('UPDATE skill_relations SET weight = ?, reviewed_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [dto.weight, id]);
      await this.audit(em, 'skill_relation', id, 'UPDATE', before, dto, actor);
      return { id };
    });
  }

  async deleteRelation(actor: string, id: number) {
    return this.ds.transaction(async (em) => {
      const [before] = await em.query('SELECT * FROM skill_relations WHERE id = ?', [id]);
      if (!before) throw new NotFoundException();
      await em.query('DELETE FROM skill_relations WHERE id = ?', [id]);
      await this.audit(em, 'skill_relation', id, 'DELETE', before, null, actor);
      return { id, deleted: true };
    });
  }

  // ----- review, fields, duplicates ----------------------------------------------------------------------------------

  async review(actor: string, dto: ReviewDto) {
    const table = REVIEW_TABLE[dto.entity];
    const ids = [...new Set(dto.ids)];
    if (!ids.length) return { reviewed: 0 };
    return this.ds.transaction(async (em) => {
      const r = await em.query(`UPDATE ${table} SET reviewed_at = CURRENT_TIMESTAMP(3) WHERE reviewed_at IS NULL AND id IN (${ids.map(() => '?').join(',')})`, ids);
      for (const id of ids) await this.audit(em, dto.entity === 'node' ? 'career_node' : dto.entity === 'skill' ? 'skill' : `skill_${dto.entity}`, id, 'APPROVE', null, { reviewed: true }, actor);
      return { reviewed: num(r.affectedRows) };
    });
  }

  async setFieldIndustry(actor: string, dto: FieldIndustryDto) {
    return this.ds.transaction(async (em) => {
      await this.industryExists(em, dto.industry);
      const [before] = await em.query('SELECT * FROM job_field_sectors WHERE field = ?', [dto.field]);
      await em.query(`INSERT INTO job_field_sectors (field, sector) VALUES (?, ?) ON DUPLICATE KEY UPDATE sector = VALUES(sector)`,
        [dto.field.trim(), dto.industry]);
      await this.audit(em, 'job_field', dto.field, before ? 'UPDATE' : 'CREATE', before ?? null, dto, actor);
      return { field: dto.field, industry: dto.industry };
    });
  }

  async fieldMap() {
    return this.ds.query(`SELECT f.field, f.sector AS industry, (SELECT COUNT(*) FROM job_postings j WHERE j.field = f.field) AS jobs
      FROM job_field_sectors f ORDER BY f.sector, f.field`);
  }

  async duplicates() {
    return findDuplicates(await this.dictionary(this.ds));
  }

  // ----- proposals (unknown terms) ---------------------------------------------------------------------------------

  /**
   * Records terms the dictionary does not know (e.g. "unmatched" of a JD analysis) with the closest known skill.
   * Known terms are ignored; the same term only increments its counter. Never changes the dictionary itself.
   */
  async recordUnknownTerms(terms: string[], origin: 'JD_ANALYSIS' | 'CV_PARSE' | 'HR_SEARCH', evidence: string | null) {
    const clean = splitList(terms.map((t) => t.slice(0, 160)).join('|')).slice(0, 30);
    if (!clean.length) return 0;
    const dict = await this.dictionary(this.ds);
    let n = 0;
    for (const term of clean) {
      const s = suggestForTerm(term, dict);
      if (s === 'KNOWN') continue;
      await this.ds.query(`INSERT INTO knowledge_proposals (kind, term, suggested_skill_id, evidence, origin)
        VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE occurrences = occurrences + 1,
          suggested_skill_id = COALESCE(suggested_skill_id, VALUES(suggested_skill_id))`,
      [s?.kind ?? 'SKILL', term, s?.skillId ?? null, evidence?.slice(0, 500) ?? null, origin]);
      n++;
    }
    return n;
  }

  async proposals(status = 'PENDING') {
    const rows = await this.ds.query(`SELECT p.id, p.kind, p.term, p.occurrences, p.origin, p.status, p.evidence, p.created_at AS createdAt,
        p.suggested_skill_id AS suggestedSkillId, s.canonical_name AS suggestedSkill, s.sector AS suggestedIndustry
      FROM knowledge_proposals p LEFT JOIN skills s ON s.id = p.suggested_skill_id
      WHERE p.status = ? ORDER BY p.occurrences DESC, p.id DESC LIMIT 300`, [status]);
    return rows.map((r: Record<string, unknown>) => ({ ...r, occurrences: num(r.occurrences) }));
  }

  async decideProposal(actor: string, id: number, dto: ProposalDecisionDto) {
    return this.ds.transaction(async (em) => {
      const [p] = await em.query('SELECT * FROM knowledge_proposals WHERE id = ? FOR UPDATE', [id]);
      if (!p) throw new NotFoundException();
      if (p.status !== 'PENDING') throw new ConflictException('Đề xuất đã được xử lý.');
      let created: Record<string, unknown> = {};
      if (dto.decision === 'APPROVE_ALIAS') {
        const skillId = dto.skillId ?? p.suggested_skill_id;
        if (!skillId) throw new BadRequestException('Chọn kỹ năng mà thuật ngữ này là tên gọi khác.');
        await this.assertTermFree(em, p.term, skillId);
        created = { aliasId: await this.insertAlias(em, skillId, p.term, 'ADMIN'), skillId };
      } else if (dto.decision === 'APPROVE_SKILL') {
        await this.assertTermFree(em, p.term, null);
        await this.industryExists(em, dto.industry ?? null);
        const r = await em.query(`INSERT INTO skills (canonical_name, category, sector, is_active, source, reviewed_at)
          VALUES (?, ?, ?, 1, 'ADMIN', CURRENT_TIMESTAMP(3))`, [p.term, dto.category ?? 'Domain', dto.industry ?? null]);
        created = { skillId: r.insertId };
        if (dto.relatedSkillId && dto.relation) {
          await em.query(`INSERT INTO skill_relations (skill_id, related_skill_id, relation, weight, source, reviewed_at)
            VALUES (?, ?, ?, ?, 'ADMIN', CURRENT_TIMESTAMP(3))`, [r.insertId, dto.relatedSkillId, dto.relation, dto.weight ?? 0.5]);
        }
      }
      await em.query(`UPDATE knowledge_proposals SET status = ?, decided_by = ?, decided_at = CURRENT_TIMESTAMP(3) WHERE id = ?`,
        [dto.decision === 'REJECT' ? 'REJECTED' : 'APPROVED', actor, id]);
      await this.audit(em, 'proposal', id, dto.decision === 'REJECT' ? 'UPDATE' : 'APPROVE', p, { ...dto, ...created }, actor);
      return { id, ...created };
    });
  }

  // ----- import / export / audit -----------------------------------------------------------------------------------

  async exportAll(format: 'json' | 'csv') {
    const [industries, nodes, skills, aliases, links, relations] = await Promise.all([
      this.ds.query('SELECT name, name_en AS nameEn, requires_content_review AS requiresContentReview, is_active AS isActive FROM industries ORDER BY display_order'),
      this.ds.query(`SELECT n.id, i.name AS industry, n.kind, n.name, n.name_en AS nameEn, n.aliases, p.name AS parent
        FROM career_nodes n JOIN industries i ON i.id = n.industry_id LEFT JOIN career_nodes p ON p.id = n.parent_id ORDER BY i.display_order, n.id`),
      this.ds.query('SELECT id, canonical_name AS name, category, sector AS industry, is_active AS isActive, source FROM skills ORDER BY canonical_name'),
      this.ds.query('SELECT skill_id AS skillId, alias FROM skill_aliases ORDER BY alias'),
      this.ds.query('SELECT sc.skill_id AS skillId, n.name FROM skill_career_nodes sc JOIN career_nodes n ON n.id = sc.node_id'),
      this.ds.query(`SELECT a.canonical_name AS \`from\`, b.canonical_name AS \`to\`, r.relation, r.weight FROM skill_relations r
        JOIN skills a ON a.id = r.skill_id JOIN skills b ON b.id = r.related_skill_id ORDER BY a.canonical_name`),
    ]);
    const skillRows = skills.map((s: Record<string, unknown>) => ({
      name: s.name, category: s.category, industry: s.industry, isActive: num(s.isActive), source: s.source,
      aliases: aliases.filter((a: { skillId: number }) => a.skillId === s.id).map((a: { alias: string }) => a.alias),
      nodes: links.filter((l: { skillId: number }) => l.skillId === s.id).map((l: { name: string }) => l.name),
    }));
    if (format === 'csv') {
      return { filename: 'skills.csv', contentType: 'text/csv; charset=utf-8', body: '﻿' + toCsv(['name', 'category', 'industry', 'aliases', 'nodes', 'source'], skillRows) };
    }
    const body = JSON.stringify({
      version: 1, exportedAt: new Date().toISOString(), industries,
      nodes: nodes.map((n: Record<string, unknown>) => ({ ...n, aliases: parseJson<string[]>(n.aliases, []) })),
      skills: skillRows, relations: relations.map((r: Record<string, unknown>) => ({ ...r, weight: Number(r.weight) })),
    }, null, 1);
    return { filename: 'knowledge-base.json', contentType: 'application/json; charset=utf-8', body };
  }

  /**
   * Adds skills (with aliases and node links by node name) and relations. Existing skills are matched by folded name
   * and only gain missing aliases/links — an import never deletes or renames. dryRun reports without writing.
   */
  async import(actor: string, dto: ImportDto) {
    const skills = dto.format === 'csv'
      ? parseCsv(dto.csv ?? '').map((r) => ({ name: r.name, category: r.category || undefined, industry: r.industry || null, aliases: splitList(r.aliases), nodes: splitList(r.nodes) }))
      : (dto.skills ?? []);
    const relations = dto.format === 'json' ? dto.relations ?? [] : [];
    const report = { createdSkills: 0, addedAliases: 0, linkedNodes: 0, createdRelations: 0, conflicts: [] as string[], unknownNodes: [] as string[] };
    const run = async (em: Q) => {
      const dict = await this.dictionary(em);
      const byKey = new Map<string, DictionaryEntry>();
      for (const e of dict) for (const t of [e.name, ...e.aliases]) byKey.set(foldKey(t), e);
      const industries = new Set((await em.query('SELECT name FROM industries')).map((r: { name: string }) => r.name));
      const nodes = await em.query('SELECT id, name FROM career_nodes');
      for (const s of skills) {
        if (!s.name?.trim()) continue;
        if (s.industry && !industries.has(s.industry)) { report.conflicts.push(`${s.name}: ngành "${s.industry}" chưa có`); continue; }
        let entry = byKey.get(foldKey(s.name));
        if (entry && foldKey(entry.name) !== foldKey(s.name)) { report.conflicts.push(`${s.name}: đang là tên gọi khác của "${entry.name}"`); continue; }
        if (!entry) {
          report.createdSkills++;
          if (!dto.dryRun) {
            const r = await em.query(`INSERT INTO skills (canonical_name, category, sector, is_active, source) VALUES (?, ?, ?, 1, 'ADMIN')`,
              [s.name.trim(), s.category ?? 'Domain', s.industry ?? null]);
            entry = { skillId: r.insertId, name: s.name.trim(), aliases: [] };
          } else entry = { skillId: -1, name: s.name.trim(), aliases: [] };
          byKey.set(foldKey(s.name), entry);
        }
        for (const a of s.aliases ?? []) {
          const owner = byKey.get(foldKey(a));
          if (owner && owner.skillId !== entry.skillId) { report.conflicts.push(`alias "${a}" đã thuộc "${owner.name}"`); continue; }
          if (owner) continue;
          report.addedAliases++;
          if (!dto.dryRun) await this.insertAlias(em, entry.skillId, a, 'ADMIN');
          byKey.set(foldKey(a), entry);
        }
        for (const nodeName of s.nodes ?? []) {
          const matches = nodes.filter((n: { name: string }) => foldKey(n.name) === foldKey(nodeName));
          if (!matches.length) { report.unknownNodes.push(nodeName); continue; }
          report.linkedNodes++;
          if (!dto.dryRun) for (const n of matches) await em.query(`INSERT IGNORE INTO skill_career_nodes (skill_id, node_id, source) VALUES (?, ?, 'ADMIN')`, [entry.skillId, n.id]);
        }
      }
      for (const r of relations) {
        const a = byKey.get(foldKey(r.from));
        const b = byKey.get(foldKey(r.to));
        if (!a || !b || a.skillId === b.skillId) { report.conflicts.push(`quan hệ ${r.from} → ${r.to}: kỹ năng chưa có`); continue; }
        report.createdRelations++;
        if (!dto.dryRun) {
          await em.query(`INSERT IGNORE INTO skill_relations (skill_id, related_skill_id, relation, weight, source) VALUES (?, ?, ?, ?, 'ADMIN')`,
            [a.skillId, b.skillId, r.relation, r.weight]);
        }
      }
      report.unknownNodes = [...new Set(report.unknownNodes)];
      if (!dto.dryRun) await this.audit(em, 'import', dto.format, 'IMPORT', null, report, actor);
    };
    if (dto.dryRun) await run(this.ds);
    else await this.ds.transaction(run);
    return { dryRun: Boolean(dto.dryRun), ...report };
  }

  async auditLog(q: AuditQuery) {
    const where: string[] = [];
    const args: unknown[] = [];
    if (q.entity) { where.push('l.entity = ?'); args.push(q.entity); }
    if (q.entityId) { where.push('l.entity_id = ?'); args.push(q.entityId); }
    const page = q.page ?? 1;
    const rows = await this.ds.query(`SELECT l.id, l.entity, l.entity_id AS entityId, l.action, l.before_data AS beforeData,
        l.after_data AS afterData, l.created_at AS createdAt, u.email AS actor
      FROM knowledge_audit_logs l LEFT JOIN users u ON u.id = l.actor_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.id DESC LIMIT 50 OFFSET ?`, [...args, (page - 1) * 50]);
    return rows.map((r: Record<string, unknown>) => ({ ...r, id: num(r.id), beforeData: parseJson(r.beforeData, null), afterData: parseJson(r.afterData, null) }));
  }

  // ----- helpers ---------------------------------------------------------------------------------------------------

  private async dictionary(em: Q): Promise<DictionaryEntry[]> {
    const [skills, aliases] = await Promise.all([
      em.query('SELECT id, canonical_name AS name FROM skills'),
      em.query('SELECT skill_id AS skillId, alias FROM skill_aliases'),
    ]);
    const by = new Map<number, string[]>();
    for (const a of aliases as { skillId: number; alias: string }[]) by.set(num(a.skillId), [...(by.get(num(a.skillId)) ?? []), a.alias]);
    return (skills as { id: number; name: string }[]).map((s) => ({ skillId: num(s.id), name: s.name, aliases: by.get(num(s.id)) ?? [] }));
  }

  /** A name or alias must not already name another skill (aliases are unique; folded keys would collide in matching). */
  private async assertTermFree(em: Q, term: string, ownSkillId: number | null) {
    const key = foldKey(term);
    if (!key) throw new BadRequestException('Tên không hợp lệ.');
    const owner = (await this.dictionary(em)).find((e) => [e.name, ...e.aliases].some((t) => foldKey(t) === key));
    if (owner && owner.skillId !== ownSkillId) throw new ConflictException(`"${term}" đã là tên của kỹ năng "${owner.name}".`);
  }

  private async insertAlias(em: Q, skillId: number, alias: string, source: 'ADMIN') {
    const r = await em.query(`INSERT INTO skill_aliases (skill_id, alias, source, reviewed_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP(3))`, [skillId, alias, source]);
    return r.insertId as number;
  }

  private async industryExists(em: Q, name: string | null) {
    if (name == null) return;
    const [row] = await em.query('SELECT id FROM industries WHERE name = ?', [name]);
    if (!row) throw new BadRequestException(`Ngành "${name}" chưa có.`);
  }

  private async checkParent(em: Q, industryId: number, kind: NodeKind, parentId: number | null, selfId: number | null) {
    if (!NODE_KINDS.includes(kind)) throw new BadRequestException('Cấp không hợp lệ.');
    const [industry] = await em.query('SELECT id FROM industries WHERE id = ?', [industryId]);
    if (!industry) throw new BadRequestException('Ngành không tồn tại.');
    let parentKind: NodeKind | null = null;
    if (parentId != null) {
      const [p] = await em.query('SELECT id, kind, industry_id AS industryId FROM career_nodes WHERE id = ?', [parentId]);
      if (!p || num(p.industryId) !== industryId) throw new BadRequestException('Nút cha phải thuộc cùng ngành.');
      parentKind = p.kind;
      if (selfId != null) {
        const all = await em.query('SELECT id, parent_id AS parentId FROM career_nodes WHERE industry_id = ?', [industryId]);
        const parentOf = new Map<number, number | null>(all.map((r: { id: number; parentId: number | null }) => [num(r.id), r.parentId == null ? null : num(r.parentId)]));
        if (createsCycle(selfId, parentId, parentOf)) throw new BadRequestException('Không thể chọn nút con làm nút cha.');
      }
    }
    if (!validParent(kind, parentKind)) {
      throw new BadRequestException('Thứ tự cấp: Lĩnh vực → Chuyên môn → Nhóm nghề → Vị trí (nút gốc phải là Lĩnh vực).');
    }
  }

  private async unique(em: Q, sql: string, args: unknown[], message: string) {
    const rows = await em.query(sql, args);
    if (rows.length) throw new ConflictException(message);
  }

  private audit(em: Q, entity: string, id: number | string, action: string, before: unknown, after: unknown, actor: string | null) {
    return em.query(`INSERT INTO knowledge_audit_logs (entity, entity_id, action, before_data, after_data, actor_id) VALUES (?, ?, ?, ?, ?, ?)`,
      [entity, String(id), action, before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after), actor]);
  }
}
