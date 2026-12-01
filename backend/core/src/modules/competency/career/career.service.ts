import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CvsService } from '../../cvs/cvs.service';
import { JobsService } from '../../jobs/jobs.service';
import { ProfileService } from '../../profile/profile.service';

/** Open job (BUSINESS_RULES §9) of a company that is not suspended, aliased j / c. */
const OPEN = `j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3)) AND c.suspended_at IS NULL`;
const SECTOR_SQL = 'COALESCE((SELECT fs.sector FROM job_field_sectors fs WHERE fs.field = j.field), j.field)';

export interface RadarQuery { sector?: string; location?: string; limit?: number }

interface NodeRow { id: number; parentId: number | null; kind: string; name: string; industry: string }

const num = (v: unknown) => Number(v ?? 0);

/**
 * Student career intelligence computed from data only (MASTER PROMPT §14 Career DNA, §17 Skill Opportunity Radar).
 * No LLM, no inferred level or percentage of "ability": counts of the platform's open jobs and the student's own
 * skills mapped onto the career taxonomy (migration 0031). The numbers describe Smart Career's job data, not the
 * whole labour market, and the answer says so.
 */
@Injectable()
export class CareerService {
  constructor(
    private readonly ds: DataSource,
    private readonly profiles: ProfileService,
    private readonly jobs: JobsService,
    private readonly cvs: CvsService,
  ) {}

  private async context(studentId: string) {
    const profile = await this.profiles.get(studentId);
    const cvVersionId = profile.cvSourceVersionId ?? await this.cvs.latestParsedVersionId(studentId);
    const owned = new Map(profile.skills.map((s) => [s.id, s.name]));
    return { profile, cvVersionId, owned };
  }

  /**
   * Skill Opportunity Radar: for the open jobs in scope (the student's sectors by default, or the sector / location
   * chosen), how many jobs and companies ask for each skill, required vs preferred, whether the student has it, its
   * learning status, and whether it is a foundation (PREREQUISITE) of another skill in the list.
   */
  async radar(studentId: string, q: RadarQuery) {
    const { profile, cvVersionId, owned } = await this.context(studentId);
    const auto = await this.jobs.studentSectors(cvVersionId, profile.field ?? null);
    const sectors = q.sector ? [q.sector] : auto.sectors;
    const where: string[] = [OPEN];
    const params: unknown[] = [];
    if (sectors.length) { where.push(`${SECTOR_SQL} IN (${sectors.map(() => '?').join(',')})`); params.push(...sectors); }
    if (q.location?.trim()) { where.push('j.location LIKE ?'); params.push(`%${q.location.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`); }
    const scope = `FROM job_postings j JOIN companies c ON c.id = j.company_id WHERE ${where.join(' AND ')}`;
    const limit = Math.min(Math.max(q.limit ?? 30, 5), 60);
    const [[total], rows] = await Promise.all([
      this.ds.query(`SELECT COUNT(*) AS jobs, COUNT(DISTINCT j.company_id) AS companies ${scope}`, params) as Promise<Record<string, unknown>[]>,
      this.ds.query(
        `SELECT s.id, s.canonical_name AS name, s.sector, s.category,
                COUNT(DISTINCT j.id) AS jobs,
                COUNT(DISTINCT CASE WHEN js.requirement = 'REQUIRED' THEN j.id END) AS required,
                COUNT(DISTINCT CASE WHEN js.requirement = 'PREFERRED' THEN j.id END) AS preferred,
                COUNT(DISTINCT j.company_id) AS companies
           FROM job_skills js JOIN job_postings j ON j.id = js.job_id JOIN companies c ON c.id = j.company_id
           JOIN skills s ON s.id = js.skill_id AND s.is_active = 1
          WHERE ${where.join(' AND ')}
          GROUP BY s.id, s.canonical_name, s.sector, s.category
          ORDER BY jobs DESC, required DESC, s.canonical_name LIMIT ?`, [...params, limit]) as Promise<Record<string, unknown>[]>,
    ]);
    const ids = rows.map((r) => Number(r.id));
    const [progress, prereq] = ids.length ? await Promise.all([
      this.ds.query(`SELECT skill_id AS skillId, status FROM learning_progress WHERE student_id = ? AND skill_id IN (${ids.map(() => '?').join(',')})`,
        [studentId, ...ids]) as Promise<{ skillId: number; status: string }[]>,
      this.ds.query(`SELECT DISTINCT skill_id AS skillId FROM skill_relations WHERE relation = 'PREREQUISITE'
          AND skill_id IN (${ids.map(() => '?').join(',')}) AND related_skill_id IN (${ids.map(() => '?').join(',')})`,
        [...ids, ...ids]) as Promise<{ skillId: number }[]>,
    ]) : [[], []];
    const learning = new Map(progress.map((p) => [Number(p.skillId), p.status]));
    const foundation = new Set(prereq.map((p) => Number(p.skillId)));
    const totalJobs = num(total.jobs);
    const items = rows.map((r) => {
      const id = Number(r.id);
      return {
        skillId: id, name: String(r.name), sector: (r.sector as string) ?? null, category: (r.category as string) ?? null,
        jobs: num(r.jobs), required: num(r.required), preferred: num(r.preferred), companies: num(r.companies),
        share: totalJobs ? Math.round((num(r.jobs) / totalJobs) * 100) : 0,
        owned: owned.has(id), learning: learning.get(id) ?? null, foundation: foundation.has(id),
      };
    });
    return {
      scope: { sectors, sectorSource: q.sector ? 'CHOSEN' : auto.source, location: q.location?.trim() || null, totalJobs, companies: num(total.companies) },
      summary: { owned: items.filter((i) => i.owned).length, missing: items.filter((i) => !i.owned).length },
      items,
      note: 'Thống kê trên các tin đang mở của Smart Career (gồm dữ liệu demo), không đại diện cho toàn bộ thị trường lao động.',
      trend: null,
    };
  }

  /**
   * Career DNA: the student's own skills placed on the career taxonomy — industries and domains they belong to,
   * specializations / job families with the skills the student has and the most-asked ones they do not, skills shared
   * by several domains, and skills not classified yet. No score, no personality trait (§14).
   */
  async dna(studentId: string) {
    const { owned } = await this.context(studentId);
    if (!owned.size) return { empty: true, primaryIndustry: null, industries: [], shared: [], unclassified: [], totalSkills: 0 };
    const ownedIds = [...owned.keys()];
    const [nodes, links] = await Promise.all([
      this.ds.query(`SELECT n.id, n.parent_id AS parentId, n.kind, n.name, i.name AS industry
          FROM career_nodes n JOIN industries i ON i.id = n.industry_id WHERE n.is_active = 1`) as Promise<NodeRow[]>,
      this.ds.query(`SELECT skill_id AS skillId, node_id AS nodeId FROM skill_career_nodes
          WHERE skill_id IN (${ownedIds.map(() => '?').join(',')})`, ownedIds) as Promise<{ skillId: number; nodeId: number }[]>,
    ]);
    const byId = new Map(nodes.map((n) => [Number(n.id), { ...n, id: Number(n.id), parentId: n.parentId == null ? null : Number(n.parentId) }]));
    const domainOf = (id: number) => {
      let n = byId.get(id);
      for (let guard = 0; n && n.kind !== 'DOMAIN' && n.parentId != null && guard < 10; guard += 1) n = byId.get(n.parentId);
      return n?.kind === 'DOMAIN' ? n : null;
    };
    const nodeSkills = new Map<number, Set<number>>();
    const skillDomains = new Map<number, Set<number>>();
    for (const l of links) {
      const nodeId = Number(l.nodeId);
      const skillId = Number(l.skillId);
      if (!byId.has(nodeId)) continue;
      (nodeSkills.get(nodeId) ?? nodeSkills.set(nodeId, new Set()).get(nodeId)!).add(skillId);
      const d = domainOf(nodeId);
      if (d) (skillDomains.get(skillId) ?? skillDomains.set(skillId, new Set()).get(skillId)!).add(d.id);
    }
    const groupIds = [...nodeSkills.keys()];
    const [demand, openJobs] = groupIds.length ? await Promise.all([
      this.ds.query(`SELECT scn.node_id AS nodeId, s.id AS skillId, s.canonical_name AS name, COUNT(DISTINCT j.id) AS jobs
          FROM skill_career_nodes scn JOIN skills s ON s.id = scn.skill_id AND s.is_active = 1
          LEFT JOIN job_skills js ON js.skill_id = s.id
          LEFT JOIN job_postings j ON j.id = js.job_id AND j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > UTC_TIMESTAMP(3))
         WHERE scn.node_id IN (${groupIds.map(() => '?').join(',')})
         GROUP BY scn.node_id, s.id, s.canonical_name`, groupIds) as Promise<{ nodeId: number; skillId: number; name: string; jobs: string }[]>,
      this.ds.query(`SELECT scn.node_id AS nodeId, COUNT(DISTINCT j.id) AS jobs
          FROM skill_career_nodes scn JOIN job_skills js ON js.skill_id = scn.skill_id
          JOIN job_postings j ON j.id = js.job_id JOIN companies c ON c.id = j.company_id
         WHERE scn.node_id IN (${groupIds.map(() => '?').join(',')}) AND ${OPEN}
         GROUP BY scn.node_id`, groupIds) as Promise<{ nodeId: number; jobs: string }[]>,
    ]) : [[], []];
    const jobsByNode = new Map(openJobs.map((r) => [Number(r.nodeId), num(r.jobs)]));
    const missingByNode = new Map<number, { skillId: number; name: string; jobs: number }[]>();
    for (const d of demand) {
      const sid = Number(d.skillId);
      if (owned.has(sid)) continue;
      const list = missingByNode.get(Number(d.nodeId)) ?? [];
      list.push({ skillId: sid, name: d.name, jobs: num(d.jobs) });
      missingByNode.set(Number(d.nodeId), list);
    }

    // industry → domain → groups (the nodes the student's skills are mapped to)
    const industries = new Map<string, Map<number, { id: number; name: string; skills: Set<number>; groups: unknown[] }>>();
    for (const [nodeId, skills] of nodeSkills) {
      const node = byId.get(nodeId)!;
      const domain = domainOf(nodeId) ?? node;
      const doms = industries.get(node.industry) ?? industries.set(node.industry, new Map()).get(node.industry)!;
      const dom = doms.get(domain.id) ?? doms.set(domain.id, { id: domain.id, name: domain.name, skills: new Set(), groups: [] }).get(domain.id)!;
      skills.forEach((s) => dom.skills.add(s));
      if (node.kind !== 'DOMAIN') {
        dom.groups.push({
          nodeId, name: node.name, kind: node.kind,
          ownedSkills: [...skills].map((s) => ({ skillId: s, name: owned.get(s)! })),
          missingSkills: (missingByNode.get(nodeId) ?? []).sort((a, b) => b.jobs - a.jobs).slice(0, 5),
          openJobs: jobsByNode.get(nodeId) ?? 0,
        });
      }
    }
    const industryList = [...industries.entries()].map(([name, doms]) => {
      const domains = [...doms.values()].map((d) => ({
        id: d.id, name: d.name, ownedSkills: d.skills.size,
        groups: (d.groups as { ownedSkills: unknown[] }[]).sort((a, b) => b.ownedSkills.length - a.ownedSkills.length),
      })).sort((a, b) => b.ownedSkills - a.ownedSkills);
      return { name, ownedSkills: new Set(domains.flatMap((d) => [...doms.get(d.id)!.skills])).size, domains };
    }).sort((a, b) => b.ownedSkills - a.ownedSkills);
    const mapped = new Set(links.map((l) => Number(l.skillId)));
    return {
      empty: false,
      primaryIndustry: industryList[0]?.name ?? null,
      industries: industryList,
      shared: [...skillDomains.entries()].filter(([, d]) => d.size >= 2).map(([s, d]) => ({ skillId: s, name: owned.get(s)!, domains: d.size })),
      unclassified: [...owned.entries()].filter(([id]) => !mapped.has(id)).map(([skillId, name]) => ({ skillId, name })),
      totalSkills: owned.size,
      note: 'Bản đồ dựa trên kỹ năng hiện có trong hồ sơ và cây ngành nghề của Smart Career; không đánh giá trình độ hay tính cách.',
    };
  }

  /**
   * Career Mobility Map (MASTER PROMPT §16): directions computed from the taxonomy and the ontology only.
   * DIRECT = specializations of the student's main industry where they already have the most skills; RELATED = other
   * specializations of that industry they touch; TRANSFER = specializations of other industries reached through skills
   * they have or skills related to them (IMPLIES / SIMILAR edges, never PREREQUISITE). Each direction lists what to learn
   * (by job demand), open jobs, and how many of those jobs require a professional licence — a direction is never
   * presented as "eligible".
   */
  async mobility(studentId: string) {
    const { owned } = await this.context(studentId);
    if (!owned.size) return { empty: true, primaryIndustry: null, direct: [], related: [], transfer: [] };
    const ownedIds = [...owned.keys()];
    const marks = ownedIds.map(() => '?').join(',');
    const [nodes, links, related] = await Promise.all([
      this.ds.query(`SELECT n.id, n.parent_id AS parentId, n.kind, n.name, i.name AS industry
          FROM career_nodes n JOIN industries i ON i.id = n.industry_id WHERE n.is_active = 1`) as Promise<NodeRow[]>,
      this.ds.query(`SELECT scn.node_id AS nodeId, s.id AS skillId, s.canonical_name AS name
          FROM skill_career_nodes scn JOIN skills s ON s.id = scn.skill_id AND s.is_active = 1`) as Promise<{ nodeId: number; skillId: number; name: string }[]>,
      this.ds.query(`SELECT DISTINCT related_skill_id AS skillId FROM skill_relations
          WHERE relation IN ('IMPLIES','SIMILAR') AND skill_id IN (${marks})`, ownedIds) as Promise<{ skillId: number }[]>,
    ]);
    const transferable = new Set(related.map((r) => Number(r.skillId)).filter((id) => !owned.has(id)));
    const byNode = new Map<number, { skillId: number; name: string }[]>();
    for (const l of links) (byNode.get(Number(l.nodeId)) ?? byNode.set(Number(l.nodeId), []).get(Number(l.nodeId))!).push({ skillId: Number(l.skillId), name: l.name });
    const cand = nodes.filter((n) => n.kind !== 'DOMAIN').map((n) => {
      const skills = byNode.get(Number(n.id)) ?? [];
      return { node: n, skills, have: skills.filter((s) => owned.has(s.skillId)), near: skills.filter((s) => transferable.has(s.skillId)) };
    }).filter((c) => c.skills.length && (c.have.length || c.near.length));
    if (!cand.length) return { empty: false, primaryIndustry: null, direct: [], related: [], transfer: [] };
    const perIndustry = new Map<string, number>();
    for (const c of cand) perIndustry.set(c.node.industry, (perIndustry.get(c.node.industry) ?? 0) + c.have.length);
    const primary = [...perIndustry.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const ids = cand.map((c) => Number(c.node.id));
    const im = ids.map(() => '?').join(',');
    const [jobs, licensed, demand] = await Promise.all([
      this.ds.query(`SELECT scn.node_id AS nodeId, COUNT(DISTINCT j.id) AS jobs FROM skill_career_nodes scn
          JOIN job_skills js ON js.skill_id = scn.skill_id JOIN job_postings j ON j.id = js.job_id JOIN companies c ON c.id = j.company_id
         WHERE scn.node_id IN (${im}) AND ${OPEN} GROUP BY scn.node_id`, ids) as Promise<{ nodeId: number; jobs: string }[]>,
      this.ds.query(`SELECT scn.node_id AS nodeId, COUNT(DISTINCT j.id) AS jobs FROM skill_career_nodes scn
          JOIN job_skills js ON js.skill_id = scn.skill_id JOIN job_postings j ON j.id = js.job_id JOIN companies c ON c.id = j.company_id
          JOIN job_qualifications q ON q.job_id = j.id AND q.kind = 'LICENSE' AND q.requirement = 'REQUIRED'
         WHERE scn.node_id IN (${im}) AND ${OPEN} GROUP BY scn.node_id`, ids) as Promise<{ nodeId: number; jobs: string }[]>,
      this.ds.query(`SELECT js.skill_id AS skillId, COUNT(DISTINCT j.id) AS jobs FROM job_skills js
          JOIN job_postings j ON j.id = js.job_id JOIN companies c ON c.id = j.company_id WHERE ${OPEN} GROUP BY js.skill_id`) as Promise<{ skillId: number; jobs: string }[]>,
    ]);
    const jobsOf = new Map(jobs.map((r) => [Number(r.nodeId), num(r.jobs)]));
    const licOf = new Map(licensed.map((r) => [Number(r.nodeId), num(r.jobs)]));
    const demandOf = new Map(demand.map((r) => [Number(r.skillId), num(r.jobs)]));
    const view = (c: (typeof cand)[number]) => ({
      nodeId: Number(c.node.id), name: c.node.name, kind: c.node.kind, industry: c.node.industry,
      domain: (() => { let n = nodes.find((x) => Number(x.id) === Number(c.node.parentId)); while (n && n.kind !== 'DOMAIN') n = nodes.find((x) => Number(x.id) === Number(n!.parentId)); return n?.name ?? null; })(),
      haveSkills: c.have.map((s) => s.name),
      transferableSkills: c.near.map((s) => s.name),
      toLearn: c.skills.filter((s) => !owned.has(s.skillId)).map((s) => ({ skillId: s.skillId, name: s.name, jobs: demandOf.get(s.skillId) ?? 0 }))
        .sort((a, b) => b.jobs - a.jobs).slice(0, 5),
      totalSkills: c.skills.length,
      openJobs: jobsOf.get(Number(c.node.id)) ?? 0,
      licensedJobs: licOf.get(Number(c.node.id)) ?? 0,
    });
    const rank = (a: (typeof cand)[number], b: (typeof cand)[number]) =>
      b.have.length - a.have.length || b.near.length - a.near.length || (jobsOf.get(Number(b.node.id)) ?? 0) - (jobsOf.get(Number(a.node.id)) ?? 0);
    const inPrimary = cand.filter((c) => c.node.industry === primary && c.have.length).sort(rank);
    const topHave = inPrimary[0]?.have.length ?? 0;
    return {
      empty: false,
      primaryIndustry: primary,
      direct: inPrimary.filter((c) => c.have.length === topHave).slice(0, 5).map(view),
      related: inPrimary.filter((c) => c.have.length < topHave).slice(0, 6).map(view),
      transfer: cand.filter((c) => c.node.industry !== primary).sort(rank).slice(0, 8).map(view),
      note: 'Hướng nghề nghiệp gợi ý từ kỹ năng hiện có và quan hệ kỹ năng; không bảo đảm đủ điều kiện tuyển dụng. Ngành có giấy phép hành nghề cần đáp ứng điều kiện pháp lý riêng.',
    };
  }
}
