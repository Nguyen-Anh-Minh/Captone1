/**
 * Skill gap + learning order (ST-12). Pure: no Nest or TypeORM imports.
 * Inputs are Core-owned data (job_skills vs student_skills). When BE-3 ships the AI skill-gap
 * service, only the caller changes: it can feed AI gaps into `orderGaps` instead of `findGaps`.
 */

export type Requirement = 'REQUIRED' | 'PREFERRED';

export interface SkillRequirement {
  jobId: string;
  jobTitle: string;
  skillId: number;
  skillName: string;
  requirement: Requirement;
  /** 1–5, null when the job does not set a level. */
  minProficiency: number | null;
}

/** Where the target level comes from: a job's own min_proficiency, or the default estimate. */
export type TargetLevelSource = 'JOB_REQUIREMENT' | 'ESTIMATED_DEFAULT';

export interface SkillGap {
  skillId: number;
  skillName: string;
  /** Best known level (assessed, else declared); null = unknown, never "level 0". */
  currentLevel: number | null;
  targetLevel: number;
  targetLevelSource: TargetLevelSource;
  /** Jobs asking for the skill, and how many of them require it. */
  demandCount: number;
  requiredCount: number;
  jobTitles: string[];
}

export interface PlannedItem extends SkillGap {
  priority: number;
  displayOrder: number;
  estimatedHours: number;
}

/** Level assumed when a job lists a skill without a minimum (scale 1–5). */
export const DEFAULT_TARGET_LEVEL = 3;
/**
 * Rough effort per proficiency level, and study time per week, used for the week plan (audit item 8).
 * Defaults 10 / 10 until real completion data exists to calibrate them; ROADMAP_HOURS_PER_LEVEL and
 * ROADMAP_STUDY_HOURS_PER_WEEK change them without a code change, and each student can set their own weekly
 * study time on the roadmap (GET /students/me/roadmap?hoursPerWeek=).
 */
const envNumber = (name: string, fallback: number, min: number, max: number) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};
export const HOURS_PER_LEVEL = envNumber('ROADMAP_HOURS_PER_LEVEL', 10, 1, 200);
export const STUDY_HOURS_PER_WEEK = envNumber('ROADMAP_STUDY_HOURS_PER_WEEK', 10, 1, 80);
/** Range a student may choose for their own weekly study time. */
export const MIN_HOURS_PER_WEEK = 1;
export const MAX_HOURS_PER_WEEK = 60;

/**
 * Skills the student lacks, holds at an unknown level, or holds below the highest level any job asks for.
 * A skill whose level is unknown (null) stays a gap until it is assessed: it is not treated as level 0
 * in the output, only kept because nothing shows the target is met.
 */
export function findGaps(requirements: SkillRequirement[], studentLevels: ReadonlyMap<number, number | null>): SkillGap[] {
  const bySkill = new Map<number, { gap: SkillGap; jobs: Set<string>; requiredBy: Set<string>; explicitMax: number | null }>();
  for (const r of requirements) {
    const entry = bySkill.get(r.skillId) ?? {
      gap: {
        skillId: r.skillId, skillName: r.skillName, currentLevel: studentLevels.get(r.skillId) ?? null,
        targetLevel: 0, targetLevelSource: 'ESTIMATED_DEFAULT', demandCount: 0, requiredCount: 0, jobTitles: [],
      },
      jobs: new Set<string>(),
      requiredBy: new Set<string>(),
      explicitMax: null,
    };
    entry.gap.targetLevel = Math.max(entry.gap.targetLevel, r.minProficiency ?? DEFAULT_TARGET_LEVEL);
    if (r.minProficiency != null) entry.explicitMax = Math.max(entry.explicitMax ?? 0, r.minProficiency);
    entry.gap.targetLevelSource = entry.explicitMax !== null && entry.explicitMax >= entry.gap.targetLevel
      ? 'JOB_REQUIREMENT' : 'ESTIMATED_DEFAULT';
    if (!entry.jobs.has(r.jobId)) {
      entry.jobs.add(r.jobId);
      if (!entry.gap.jobTitles.includes(r.jobTitle)) entry.gap.jobTitles.push(r.jobTitle);
    }
    if (r.requirement === 'REQUIRED') entry.requiredBy.add(r.jobId);
    entry.gap.demandCount = entry.jobs.size;
    entry.gap.requiredCount = entry.requiredBy.size;
    bySkill.set(r.skillId, entry);
  }
  return [...bySkill.values()].map((e) => e.gap).filter((g) => g.currentLevel === null || g.currentLevel < g.targetLevel);
}

/**
 * Priority 1 (learn first) … 4: required skills before preferred ones, and within each,
 * skills wanted by several jobs before skills wanted by only one.
 */
export function priorityOf(gap: SkillGap): number {
  const base = gap.requiredCount > 0 ? 1 : 3;
  return gap.demandCount > 1 ? base : base + 1;
}

/** Effort estimate only: an unknown level is planned from the start, it is not reported as level 0. */
export function estimatedHours(gap: Pick<SkillGap, 'currentLevel' | 'targetLevel'>): number {
  const from = gap.currentLevel ?? 0;
  return Math.max(0, gap.targetLevel - from) * HOURS_PER_LEVEL;
}

/** For a single target job every gap is wanted once, so required vs preferred alone decides. */
export function orderGaps(gaps: SkillGap[]): PlannedItem[] {
  return gaps
    .map((g) => ({ ...g, priority: priorityOf(g), estimatedHours: estimatedHours(g), displayOrder: 0 }))
    .sort((a, b) =>
      a.priority - b.priority
      || b.demandCount - a.demandCount
      || b.estimatedHours - a.estimatedHours
      || a.skillName.localeCompare(b.skillName))
    .map((item, i) => ({ ...item, displayOrder: i + 1 }));
}

/** Consecutive study windows, in weeks from the start, following display order. */
export function weekPlan(hours: number[], perWeek = STUDY_HOURS_PER_WEEK): { weekFrom: number; weekTo: number }[] {
  let done = 0;
  return hours.map((h) => {
    const weekFrom = Math.floor(done / perWeek) + 1;
    done += h;
    const weekTo = Math.max(weekFrom, Math.ceil(done / perWeek));
    return { weekFrom, weekTo };
  });
}

/** Short text shown under the skill ("Cần cho việc …"). */
export function guidanceFor(gap: Pick<SkillGap, 'jobTitles'>, maxTitles = 3): string {
  const titles = gap.jobTitles.slice(0, maxTitles).join(', ');
  const more = gap.jobTitles.length > maxTitles ? ` và ${gap.jobTitles.length - maxTitles} việc khác` : '';
  return `Cần cho: ${titles}${more}`;
}
