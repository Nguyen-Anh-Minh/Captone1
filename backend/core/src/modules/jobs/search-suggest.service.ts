import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  likeEscape, normalizeSuggestQuery, relatedTerms, type SuggestCareer, type SuggestCompany, type SuggestJob, type SuggestSkill,
  type Discover, type DiscoverJob, type Suggestions,
} from './domain/suggest';
import { OPEN_JOB_SQL } from './jobs.service';

/**
 * "Tìm theo ngữ cảnh" (2026-12): suggestions under the search box while typing. Read-only projection of the skill
 * dictionary (names + aliases, accent-insensitive by the utf8mb4_0900_ai_ci collation), the skill ontology
 * (skill_relations), the career taxonomy (career_nodes), open jobs and verified companies. Never personal data.
 */
@Injectable()
export class SearchSuggestService {
  constructor(private readonly ds: DataSource) {}

  async suggest(raw: unknown): Promise<Suggestions> {
    const query = normalizeSuggestQuery(raw);
    const empty: Suggestions = { query, skills: [], jobs: [], companies: [], careers: [], related: [] };
    if (!query) return empty;
    const esc = likeEscape(query);
    const any = `%${esc}%`;
    const prefix = `${esc}%`;
    const [skills, jobs, companies, careers] = await Promise.all([
      this.skills(any, prefix), this.jobs(any, prefix), this.companies(any, prefix), this.careers(any, prefix),
    ]);
    return { query, skills, jobs, companies, careers, related: relatedTerms(query, skills, careers) };
  }

  /**
   * What the search box shows when focused, before typing: popular keywords (skills most asked for by open postings,
   * then the busiest job fields) and the newest open postings of verified companies.
   */
  async discover(): Promise<Discover> {
    const [skills, fields, jobs]: [{ name: string; n: number | string }[], { field: string; n: number | string }[], DiscoverJob[]] = await Promise.all([
      this.ds.query(
        `SELECT s.canonical_name AS name, COUNT(DISTINCT j.id) AS n FROM job_skills js JOIN skills s ON s.id = js.skill_id
           JOIN job_postings j ON j.id = js.job_id WHERE s.is_active = 1 AND ${OPEN_JOB_SQL}
          GROUP BY s.id, s.canonical_name ORDER BY n DESC, s.canonical_name LIMIT 8`),
      this.ds.query(
        `SELECT j.field, COUNT(*) AS n FROM job_postings j WHERE ${OPEN_JOB_SQL} AND j.field IS NOT NULL AND j.field <> ''
          GROUP BY j.field ORDER BY n DESC LIMIT 4`),
      this.ds.query(
        `SELECT j.id, j.title, c.name AS company, j.location, j.salary_min AS salaryMin, j.salary_max AS salaryMax
           FROM job_postings j JOIN companies c ON c.id = j.company_id
          WHERE ${OPEN_JOB_SQL} ORDER BY j.origin = 'PLATFORM' DESC, j.published_at DESC, j.source_row LIMIT 5`),
    ]);
    return {
      keywords: [...skills.map((s) => ({ term: s.name, openJobs: Number(s.n), kind: 'SKILL' as const })),
        ...fields.map((f) => ({ term: f.field, openJobs: Number(f.n), kind: 'FIELD' as const }))],
      jobs,
    };
  }

  private async skills(any: string, prefix: string): Promise<SuggestSkill[]> {
    const rows: { id: number; name: string }[] = await this.ds.query(
      `SELECT s.id, s.canonical_name AS name,
              MIN(CASE WHEN s.canonical_name LIKE ? THEN 0 WHEN a.alias LIKE ? THEN 1 WHEN s.canonical_name LIKE ? THEN 2 ELSE 3 END) AS rk
         FROM skills s LEFT JOIN skill_aliases a ON a.skill_id = s.id
        WHERE s.is_active = 1 AND (s.canonical_name LIKE ? OR a.alias LIKE ?)
        GROUP BY s.id, s.canonical_name ORDER BY rk, CHAR_LENGTH(s.canonical_name) LIMIT 5`,
      [prefix, prefix, any, any, any]);
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [related, counts]: [{ id: number; name: string }[], { id: number; n: number | string }[]] = await Promise.all([
      this.ds.query(
        `SELECT r.skill_id AS id, s2.canonical_name AS name FROM skill_relations r JOIN skills s2 ON s2.id = r.related_skill_id
          WHERE r.skill_id IN (?) AND s2.is_active = 1 ORDER BY r.weight DESC, s2.canonical_name`, [ids]),
      this.ds.query(
        `SELECT js.skill_id AS id, COUNT(DISTINCT j.id) AS n FROM job_skills js JOIN job_postings j ON j.id = js.job_id
          WHERE js.skill_id IN (?) AND ${OPEN_JOB_SQL} GROUP BY js.skill_id`, [ids]),
    ]);
    return rows.map((r) => ({
      id: r.id, name: r.name,
      openJobs: Number(counts.find((c) => c.id === r.id)?.n ?? 0),
      related: [...new Set(related.filter((x) => x.id === r.id).map((x) => x.name))].slice(0, 4),
    }));
  }

  private jobs(any: string, prefix: string): Promise<SuggestJob[]> {
    return this.ds.query(
      `SELECT j.id, j.title, c.name AS company, j.location FROM job_postings j JOIN companies c ON c.id = j.company_id
        WHERE ${OPEN_JOB_SQL} AND (j.title LIKE ? OR c.name LIKE ?)
        ORDER BY (j.title LIKE ?) DESC, j.published_at DESC LIMIT 5`, [any, any, prefix]);
  }

  private async companies(any: string, prefix: string): Promise<SuggestCompany[]> {
    const rows: { id: string; name: string; openJobs: number | string }[] = await this.ds.query(
      `SELECT c.id, c.name, (SELECT COUNT(*) FROM job_postings j WHERE j.company_id = c.id AND ${OPEN_JOB_SQL}) AS openJobs
         FROM companies c WHERE c.verification_status = 'VERIFIED' AND c.suspended_at IS NULL AND c.name LIKE ?
        ORDER BY (c.name LIKE ?) DESC, openJobs DESC LIMIT 3`, [any, prefix]);
    return rows.map((r) => ({ ...r, openJobs: Number(r.openJobs) }));
  }

  private async careers(any: string, prefix: string): Promise<SuggestCareer[]> {
    const rows: { id: number; name: string; industry: string }[] = await this.ds.query(
      `SELECT n.id, n.name, i.name AS industry FROM career_nodes n JOIN industries i ON i.id = n.industry_id
        WHERE n.is_active = 1 AND i.is_active = 1 AND n.kind IN ('JOB_ROLE','JOB_FAMILY','SPECIALIZATION')
          AND (n.name LIKE ? OR n.name_en LIKE ? OR CAST(n.aliases AS CHAR) LIKE ?)
        ORDER BY (n.name LIKE ?) DESC, CHAR_LENGTH(n.name) LIMIT 3`, [any, any, any, prefix]);
    if (!rows.length) return [];
    const skills: { id: number; name: string }[] = await this.ds.query(
      `SELECT sc.node_id AS id, s.canonical_name AS name FROM skill_career_nodes sc JOIN skills s ON s.id = sc.skill_id
        WHERE sc.node_id IN (?) AND s.is_active = 1 ORDER BY s.canonical_name`, [rows.map((r) => r.id)]);
    return rows.map((r) => ({ ...r, skills: skills.filter((s) => s.id === r.id).map((s) => s.name).slice(0, 4) }));
  }
}
