/**
 * A student's level in one skill as Core resolves it (module competency). Shared by the roadmap,
 * profile and assessment features. `value` is null when the level is unknown: never show it as 0/5.
 */
export type SkillLevelStatus = 'NOT_ASSESSED' | 'SELF_REPORTED' | 'ASSESSED';
export type SkillLevelSource = 'NONE' | 'CV_DETECTED' | 'SELF_REPORTED' | 'LEGACY' | 'ASSESSMENT';

export interface SkillLevel {
  status: SkillLevelStatus;
  source: SkillLevelSource;
  /** 0–5 when ASSESSED (0 = assessed, Level 1 not met), 1–5 when declared, null when NOT_ASSESSED. */
  value: number | null;
  /** 0–1, only for an assessment. */
  confidence: number | null;
  assessedAt: string | null;
  attemptId: string | null;
}

export type TargetLevelSource = 'JOB_REQUIREMENT' | 'ESTIMATED_DEFAULT';
