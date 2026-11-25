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

/** Item of GET /companies/me/jobs/:id/talent. Anonymous until the student applied or accepted an invitation. */
export interface TalentCandidate {
  ref: string;
  alias: string;
  score: number;
  confidence: number;
  matchedSkills: string[];
  missingSkills: string[];
  factors: TalentFactor[];
  okfVersion: string;
  invitation: InvitationStatus | null;
  applied: boolean;
  identity: { fullName: string; email: string } | null;
}

export interface StudentInvitation {
  id: string;
  status: InvitationStatus;
  message: string | null;
  createdAt: string;
  job: { id: string; title: string; companyName: string; status: string } | null;
}
