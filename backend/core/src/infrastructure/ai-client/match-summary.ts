/**
 * Match summary returned by the AI Service (MatchingService, OKF okf-2): the same object for the student's job list
 * and HR's candidate ranking. Core only passes it through; it never computes or changes a score.
 */
export interface AiMatchSummary {
  displayScore: number | null; okfScore: number | null; confidence: number | null;
  matchedSkills: string[]; missingSkills: string[]; okfVersion: string;
  overallScore?: number | null; scoreRange?: [number, number] | null; observedScore?: number | null;
  evidenceCoverage?: number | null; dataSufficiency?: 'SUFFICIENT' | 'LIMITED' | 'INSUFFICIENT' | null;
  eligibilityStatus?: 'REQUIREMENTS_MET' | 'REQUIREMENTS_NOT_MET' | 'VERIFICATION_REQUIRED' | 'INSUFFICIENT_DATA' | null;
  eligibilityReasons?: string[]; partialSkills?: string[]; unverifiedSkills?: string[];
  jobVersion?: string | null; calculatedAt?: string | null;
}

/** Explanation fields of a summary, with stable defaults for an AI Service that does not send them yet. */
export function matchExplanation(r: AiMatchSummary) {
  return {
    overallScore: r.overallScore ?? null, scoreRange: r.scoreRange ?? null, observedScore: r.observedScore ?? null,
    evidenceCoverage: r.evidenceCoverage ?? null, dataSufficiency: r.dataSufficiency ?? null,
    eligibilityStatus: r.eligibilityStatus ?? null, eligibilityReasons: r.eligibilityReasons ?? [],
    partialSkills: r.partialSkills ?? [], unverifiedSkills: r.unverifiedSkills ?? [],
    jobVersion: r.jobVersion ?? null, calculatedAt: r.calculatedAt ?? null,
  };
}
