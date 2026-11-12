/**
 * What the platform knows about a student's level in one skill, and where it comes from.
 * Pure: no Nest or TypeORM imports. Four sources are kept apart (BUSINESS_RULES §2, assessment):
 *  - CV detection says only that the skill appears in the CV (no level);
 *  - a declared level is the student's own (SELF_REPORTED) or pre-dates provenance tracking (LEGACY);
 *  - an assessed level comes only from a graded assessment attempt (0–5);
 *  - learning progress (roadmap item status) never changes any of the above.
 */

export type LevelStatus = 'NOT_ASSESSED' | 'SELF_REPORTED' | 'ASSESSED';
export type LevelSource = 'NONE' | 'CV_DETECTED' | 'SELF_REPORTED' | 'LEGACY' | 'ASSESSMENT';
export type ProficiencySource = 'LEGACY' | 'SELF_REPORTED';

/** A row of student_skills, reduced to what level resolution needs. */
export interface ProfileSkillFact {
  proficiency: number | null;
  proficiencySource: ProficiencySource | null;
  fromCv: boolean;
}

/** The latest graded attempt whose result is ASSESSED. */
export interface AssessedFact {
  level: number;
  confidence: number | null;
  gradedAt: Date;
  attemptId: string;
}

export interface SkillLevelView {
  status: LevelStatus;
  source: LevelSource;
  /** 0–5 when ASSESSED, 1–5 when declared, null when NOT_ASSESSED (never shown as 0/5). */
  value: number | null;
  confidence: number | null;
  assessedAt: Date | null;
  attemptId: string | null;
}

const view = (status: LevelStatus, source: LevelSource, value: number | null): SkillLevelView =>
  ({ status, source, value, confidence: null, assessedAt: null, attemptId: null });

/** An assessment wins; a declared level is labelled by its source; otherwise the level is unknown. */
export function resolveSkillLevel(profile: ProfileSkillFact | undefined, assessed: AssessedFact | undefined): SkillLevelView {
  if (assessed) {
    return {
      status: 'ASSESSED', source: 'ASSESSMENT', value: assessed.level,
      confidence: assessed.confidence, assessedAt: assessed.gradedAt, attemptId: assessed.attemptId,
    };
  }
  if (profile && profile.proficiency !== null) {
    return view('SELF_REPORTED', profile.proficiencySource === 'SELF_REPORTED' ? 'SELF_REPORTED' : 'LEGACY', profile.proficiency);
  }
  return view('NOT_ASSESSED', profile?.fromCv ? 'CV_DETECTED' : 'NONE', null);
}
