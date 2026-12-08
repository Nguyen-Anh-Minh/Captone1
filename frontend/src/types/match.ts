/**
 * Match explanation of OKF okf-2 (backend/ai/okf/engine.py, docs/evaluation/SCORING_METHODOLOGY.md).
 * The same object reaches the student's job pages and HR's candidate ranking; the UI never computes a score.
 */
export type RequirementStatus =
  | 'SATISFIED' | 'PARTIALLY_SATISFIED' | 'NOT_SATISFIED' | 'UNKNOWN' | 'NOT_APPLICABLE' | 'VERIFICATION_REQUIRED';

export type EligibilityStatus = 'REQUIREMENTS_MET' | 'REQUIREMENTS_NOT_MET' | 'VERIFICATION_REQUIRED' | 'INSUFFICIENT_DATA';
export type DataSufficiency = 'SUFFICIENT' | 'LIMITED' | 'INSUFFICIENT';
export type MatchType = 'EXACT_MATCH' | 'ALIAS_MATCH' | 'RELATED_SKILL' | 'TRANSFERABLE_SKILL' | 'PREREQUISITE' | 'NO_MATCH';

/** One requirement of a criterion (a job skill, a degree, a licence...). */
export interface MatchRequirement {
  status: RequirementStatus;
  low: number;
  high: number;
  reason: string;
  requirement?: 'REQUIRED' | 'PREFERRED';
  skill?: string;
  name?: string;
  matchType?: MatchType;
  via?: string | null;
  evidenceSource?: 'CV_EXTRACTED' | 'SELF_DECLARED' | 'ASSESSMENT_VERIFIED' | null;
}

export interface MatchCriterion {
  criterion: 'skills' | 'experience' | 'education' | 'certification' | 'domain' | 'assessment';
  label: string;
  status: RequirementStatus;
  low: number;
  high: number;
  provisional: number;
  coverage: number;
  weight: number;
  effectiveWeight: number;
  contribution: number;
  scored: boolean;
  nodata: boolean;
  reason: string;
  items: MatchRequirement[];
  limitation?: boolean;
}

/** Fields every match summary carries (student list, job detail, HR ranking). */
export interface MatchExplanation {
  /** Professional Fit Score, 0-100: provisional value inside scoreRange; the ranking key. */
  overallScore: number | null;
  scoreRange: [number, number] | null;
  /** Over criteria with data only. Information, never a ranking key. */
  observedScore: number | null;
  /** 0-1: share of the applicable weight backed by evaluable evidence. */
  evidenceCoverage: number | null;
  dataSufficiency: DataSufficiency | null;
  eligibilityStatus: EligibilityStatus | null;
  eligibilityReasons: string[];
  partialSkills: string[];
  unverifiedSkills: string[];
  jobVersion?: string | null;
  calculatedAt?: string | null;
  /** okf-2.2: score before the bonus (0-100). */
  baseScore?: number | null;
  /** okf-2.2: extra points (0-1, at most `cap`) for experience, projects and certificates; never a penalty. */
  bonus?: { points: number; cap: number; items: { kind: string; points: number; reason: string }[] } | null;
}
