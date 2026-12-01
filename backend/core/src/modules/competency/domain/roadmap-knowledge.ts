/**
 * Knowledge context of roadmap items (MASTER PROMPT ADDENDUM §11–§12). Pure: groups and labels from rows of the
 * career taxonomy, never from a list of industries in code — a new industry added by Admin shows up by itself.
 */
export interface SkillKnowledgeRow { skillId: number; industry: string | null; nodeName: string | null; nodeKind: string | null; parentName: string | null }
export interface SkillLinkRow { skillId: number; otherName: string; relation: 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE'; direction: 'OUT' | 'IN' }
export interface JobDemandRow { skillId: number; jobId: string; companyId: string; requirement: 'REQUIRED' | 'PREFERRED' }

export interface SkillKnowledge {
  industry: string | null;
  /** Professional group shown as the section title: the skill's specialization in its own industry. */
  group: string;
  domain: string | null;
  related: string[];
  prerequisites: string[];
  jobCount: number;
  companyCount: number;
  requiredCount: number;
  preferredCount: number;
}

export const GENERAL_GROUP = 'Kỹ năng chung';
const KIND_RANK: Record<string, number> = { SPECIALIZATION: 0, JOB_FAMILY: 1, DOMAIN: 2, JOB_ROLE: 3 };

export function skillKnowledge(skillIds: number[], nodes: SkillKnowledgeRow[], links: SkillLinkRow[], demand: JobDemandRow[]): Map<number, SkillKnowledge> {
  const out = new Map<number, SkillKnowledge>();
  for (const id of skillIds) {
    const own = nodes.filter((n) => n.skillId === id);
    const industry = own[0]?.industry ?? null;
    // Prefer a node of the skill's own industry (Excel has no industry: it stays "general").
    const best = industry === null ? undefined : own.filter((n) => n.nodeName)
      .sort((a, b) => (KIND_RANK[a.nodeKind ?? ''] ?? 9) - (KIND_RANK[b.nodeKind ?? ''] ?? 9) || (a.nodeName ?? '').localeCompare(b.nodeName ?? '', 'vi'))[0];
    const mine = links.filter((l) => l.skillId === id);
    const jobs = demand.filter((d) => d.skillId === id);
    const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, 'vi'));
    out.set(id, {
      industry,
      group: best?.nodeName ?? GENERAL_GROUP,
      domain: best ? (best.nodeKind === 'DOMAIN' ? best.nodeName : best.parentName) : null,
      // Related = curated IMPLIES / SIMILAR either way. Prerequisites = skills that are a foundation OF this one.
      related: uniq(mine.filter((l) => l.relation !== 'PREREQUISITE').map((l) => l.otherName)).slice(0, 6),
      prerequisites: uniq(mine.filter((l) => l.relation === 'PREREQUISITE' && l.direction === 'IN').map((l) => l.otherName)),
      jobCount: new Set(jobs.map((j) => j.jobId)).size,
      companyCount: new Set(jobs.map((j) => j.companyId)).size,
      requiredCount: new Set(jobs.filter((j) => j.requirement === 'REQUIRED').map((j) => j.jobId)).size,
      preferredCount: new Set(jobs.filter((j) => j.requirement === 'PREFERRED').map((j) => j.jobId)).size,
    });
  }
  return out;
}
