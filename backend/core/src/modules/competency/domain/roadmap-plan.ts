/**
 * Learning roadmap, computed on every read (ST-12). Pure: no Nest or TypeORM imports.
 * Inputs: what open jobs require, what the CURRENT CV says (level facts), assessed levels and the
 * student's own learning progress. Nothing here is stored, so a new CV or a new assessment shows at once.
 *
 * States of a required skill:
 *  - NEEDS_ASSESSMENT: in the CV but the level is unknown or only declared -> assess before learning;
 *  - TO_LEARN: not in the CV, or assessed below the target;
 *  - ACHIEVED: an assessment reached the target (only an assessment can say this).
 * Learning progress (NOT_STARTED / IN_PROGRESS / READY = "đã học xong, chờ đánh giá lại") never changes a level.
 */
import { estimatedHours, findGaps, priorityOf, SkillRequirement, TargetLevelSource, weekPlan } from './skill-gap';
import { SkillLevelView } from './skill-level';

export type ItemState = 'NEEDS_ASSESSMENT' | 'TO_LEARN' | 'ACHIEVED';
export type LearningStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'READY';
export const LEARNING_STATUSES: LearningStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'READY'];
export type NextAction = 'ASSESS' | 'START' | 'CONTINUE' | 'REASSESS' | 'NONE';

export interface SkillContext {
  level: SkillLevelView;
  inCv: boolean;
  progress: LearningStatus;
  assessable: boolean;
}

export interface RoadmapItem {
  skillId: number;
  skillName: string;
  state: ItemState;
  inCv: boolean;
  level: SkillLevelView;
  targetLevel: number;
  targetLevelSource: TargetLevelSource;
  required: boolean;
  demandCount: number;
  jobTitles: string[];
  priority: number;
  progress: LearningStatus;
  nextAction: NextAction;
  assessmentAvailable: boolean;
  /** Estimate only; null for ACHIEVED skills. */
  estimatedHours: number | null;
  weekFrom: number | null;
  weekTo: number | null;
}

export function stateOf(level: SkillLevelView, inCv: boolean, targetLevel: number): ItemState {
  if (level.status === 'ASSESSED') return (level.value ?? 0) >= targetLevel ? 'ACHIEVED' : 'TO_LEARN';
  return inCv ? 'NEEDS_ASSESSMENT' : 'TO_LEARN';
}

export function nextActionOf(state: ItemState, progress: LearningStatus, assessable: boolean): NextAction {
  if (state === 'ACHIEVED') return 'NONE';
  if (state === 'NEEDS_ASSESSMENT') return assessable ? 'ASSESS' : progress === 'NOT_STARTED' ? 'START' : 'CONTINUE';
  if (progress === 'READY') return assessable ? 'REASSESS' : 'NONE';
  return progress === 'IN_PROGRESS' ? 'CONTINUE' : 'START';
}

const STATE_ORDER: Record<ItemState, number> = { NEEDS_ASSESSMENT: 0, TO_LEARN: 1, ACHIEVED: 2 };

/**
 * Every skill the targeted jobs ask for, with its state. Order: skills to assess first (cheap and they
 * change the picture), then skills to learn by priority, then achieved ones. Weeks are planned only
 * over skills still to learn.
 */
export function planRoadmap(
  requirements: SkillRequirement[], contextOf: (skillId: number) => SkillContext, hoursPerWeek?: number,
): RoadmapItem[] {
  const items = findGaps(requirements, new Map()).map((demand) => {
    const ctx = contextOf(demand.skillId);
    const state = stateOf(ctx.level, ctx.inCv, demand.targetLevel);
    return {
      skillId: demand.skillId,
      skillName: demand.skillName,
      state,
      inCv: ctx.inCv,
      level: ctx.level,
      targetLevel: demand.targetLevel,
      targetLevelSource: demand.targetLevelSource,
      required: demand.requiredCount > 0,
      demandCount: demand.demandCount,
      jobTitles: demand.jobTitles,
      priority: priorityOf(demand),
      progress: ctx.progress,
      nextAction: nextActionOf(state, ctx.progress, ctx.assessable),
      assessmentAvailable: ctx.assessable,
      estimatedHours: state === 'ACHIEVED' ? null : estimatedHours({ currentLevel: ctx.level.value, targetLevel: demand.targetLevel }),
      weekFrom: null as number | null,
      weekTo: null as number | null,
    };
  }).sort((a, b) =>
    STATE_ORDER[a.state] - STATE_ORDER[b.state]
    || a.priority - b.priority
    || b.demandCount - a.demandCount
    || a.skillName.localeCompare(b.skillName));

  const learning = items.filter((i) => i.state === 'TO_LEARN');
  weekPlan(learning.map((i) => i.estimatedHours ?? 0), hoursPerWeek).forEach((w, k) => {
    learning[k].weekFrom = w.weekFrom;
    learning[k].weekTo = w.weekTo;
  });
  return items;
}
