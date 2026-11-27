import type { MatchCriterion, MatchExplanation } from '@/types/match';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

/** One OKF factor (same shape as the job match explanation). */
export interface TalentFactor {
  type: string;
  label: string;
  value: number;
  skill?: string;
  via?: string;
  levelSource?: string;
  requirement?: 'REQUIRED' | 'PREFERRED';
}

/** Item of GET /companies/me/jobs/:id/talent. Anonymous until the student applied or accepted an invitation.
 * Score fields are the student's own match for that job (same AI result), never recomputed here. */
export interface TalentCandidate extends MatchExplanation {
  ref: string;
  alias: string;
  score: number;
  confidence: number;
  matchedSkills: string[];
  missingSkills: string[];
  factors: TalentFactor[];
  criteria: MatchCriterion[];
  limitations: string[];
  okfVersion: string;
  invitation: InvitationStatus | null;
  applied: boolean;
  identity: { fullName: string; email: string } | null;
}

export interface TalentSearchResponse {
  jobId: string;
  /** Ranked by Professional Fit Score. */
  items: TalentCandidate[];
  /** Too little CV evidence: listed apart, not ranked, not dropped. */
  insufficientData?: TalentCandidate[];
}

export interface StudentInvitation {
  id: string;
  status: InvitationStatus;
  message: string | null;
  createdAt: string;
  job: { id: string; title: string; companyName: string; status: string } | null;
}

/** GET /companies/me/talent/search?q= — keyword search across industries (MASTER PROMPT ADDENDUM §10). */
export type KeywordGroup = 'DIRECT' | 'RELATED' | 'TRANSFERABLE' | 'INSUFFICIENT';
export interface KeywordHit { ref: string; alias: string; matched: string[]; related: string[]; transferable: string[] }
export interface KeywordSearchResponse {
  query: string;
  recognised: boolean;
  resolved: { skills: string[]; nodes: { name: string; kind: string; industry: string }[] };
  groups: Record<KeywordGroup, KeywordHit[]>;
  poolSize: number;
}
