/** Shapes of the Core assessment endpoints (module competency). Contract: docs/FEATURE_MAP.md "Đánh giá kỹ năng". */
import type { SkillLevel } from '@/types/skill-level';

export type AttemptStatus = 'IN_PROGRESS' | 'GRADED' | 'EXPIRED';
export type AttemptResult = 'ASSESSED' | 'INSUFFICIENT_DATA';

export interface AssessmentQuestion {
  id: number;
  type: 'MCQ' | 'CODE_READING';
  competencyCode: string;
  competencyName: string;
  level: number;
  prompt: string;
  codeSnippet: string | null;
  options: { key: string; text: string }[];
  maxPoints: number;
  /** Only after grading. */
  yourAnswer?: string | null;
  correct?: boolean;
}

export interface CompetencyScore {
  code: string;
  name: string;
  level: number;
  earned: number;
  max: number;
  answered: number;
  total: number;
}

export interface AssessmentAttempt {
  id: string;
  skillId: number;
  skillName: string;
  status: AttemptStatus;
  scoringVersion: string;
  /** AI_GENERATED: questions written by AI and cross-checked by a second AI pass, not yet reviewed by a person. */
  bankOrigin: 'CURATED' | 'AI_GENERATED';
  bankReviewed: boolean;
  startedAt: string;
  expiresAt: string;
  gradedAt: string | null;
  result: AttemptResult | null;
  score: number | null;
  assessedLevel: number | null;
  confidence: number | null;
  breakdown: {
    answeredRatio: number;
    competencies: CompetencyScore[];
    levels: { level: number; earned: number; max: number; questions: number; passed: boolean }[];
    levelRule: string;
  } | null;
  questions: AssessmentQuestion[];
}

export interface AttemptSummary {
  id: string;
  skillId: number;
  skillName: string;
  status: AttemptStatus;
  result: AttemptResult | null;
  score: number | null;
  assessedLevel: number | null;
  confidence: number | null;
  scoringVersion: string;
  startedAt: string;
  gradedAt: string | null;
}

/** Only the skills of the current CV; skills of a deleted or older CV are not listed. */
export interface SkillLevels {
  cvVersionId: string | null;
  skills: { skillId: number; skillName: string; level: SkillLevel; assessmentAvailable: boolean }[];
}
