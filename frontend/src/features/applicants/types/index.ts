import type { MatchCriterion, MatchExplanation } from '@/types/match';

/** Shapes of GET /companies/me/jobs/:jobId/applications and PATCH /applications/:id/status (Core applications). */

export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
/** Statuses an employer may move to (ChangeStatusDto). */
export type HrTargetStatus = 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';

export interface Applicant {
  id: string;
  studentId: string;
  jobId: string;
  cvVersionId: string;
  coverLetter: string | null;
  status: ApplicationStatus;
  /** Advisory AI score (0–100) snapshot at apply time; null when not computed. */
  matchScore: number | null;
  appliedAt: string;
  updatedAt: string;
  fullName: string;
  email: string;
  scoreLabel: string;
  /** Next statuses allowed by the Core status machine (BE-2) — the FE never re-defines the machine. */
  allowedTransitions: HrTargetStatus[];
}

/** GET /companies/me/applications/:id — "Chi tiết ứng viên" (BE-2). */
export interface ApplicantDetail {
  id: string;
  jobId: string;
  studentId: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  matchScore: number | null;
  appliedAt: string;
  scoreLabel: string;
  job: { id: string; title: string };
  candidate: { id: string; fullName: string | null; email: string | null; phone: string | null };
  profile: {
    headline: string | null;
    field: string | null;
    location: string | null;
    summary: string | null;
    skills: { id: number; name: string; proficiency: number; years: string | null }[];
  } | null;
  cv: { versionId: string; name: string; versionNo: number; parseStatus: string; downloadUrl: string } | null;
  history: { id: number; fromStatus: ApplicationStatus | null; toStatus: ApplicationStatus; note: string | null; changedAt: string }[];
  /** The student's own answers to missing / to-verify requirements ("tự khai"); never part of the score. */
  gapAnswers?: { kind: 'SKILL' | 'QUALIFICATION'; item: string; answer: 'HAVE' | 'LEARNING' | 'NO'; note: string | null; updatedAt: string }[];
  allowedTransitions: HrTargetStatus[];
}

export type InterviewMode = 'ONLINE' | 'ONSITE';
export type InterviewStatus = 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'DONE';

/** Interview (HR-09, BE-2 module interviews). */
export interface Interview {
  id: string;
  applicationId: string;
  scheduledAt: string;
  durationMin: number;
  mode: InterviewMode;
  locationOrLink: string | null;
  note: string | null;
  status: InterviewStatus;
  cancelReason: string | null;
}

export interface ScheduleInterviewInput {
  applicationId: string;
  scheduledAt: string;
  durationMin?: number;
  mode: InterviewMode;
  locationOrLink: string;
  note?: string;
}

export type ApplicantSort = 'matchScore' | 'appliedAt';

export interface ApplicantQuery {
  sort: ApplicantSort;
  status?: ApplicationStatus;
  minScore?: number;
}

export interface ChangeStatusInput {
  id: string;
  toStatus: HrTargetStatus;
  note?: string;
}

/** ChangeStatusDto: note @MaxLength(500). */
export const MAX_NOTE_LENGTH = 500;

/** GET /companies/me/applications — every applicant of the company (ATS board / table). */
export interface HrApplication {
  id: string;
  status: Exclude<ApplicationStatus, 'WITHDRAWN'>;
  matchScore: number | null;
  appliedAt: string;
  updatedAt: string;
  studentId: string;
  fullName: string | null;
  email: string | null;
  jobId: string;
  jobTitle: string;
  jobField: string;
  allowedTransitions: HrTargetStatus[];
  scoreLabel: string;
}

export interface HrApplicationQuery {
  jobId?: string;
  status?: Exclude<ApplicationStatus, 'WITHDRAWN'>;
  q?: string;
  sort?: ApplicantSort;
  page?: number;
  size?: number;
}

export interface Paged<T> { items: T[]; total: number; page: number; size: number }

/** GET /companies/me/jobs/:id/ranking — applicants ranked by OKF with the match explanation (decision support). */
export interface RankedApplicant extends MatchExplanation {
  applicationId: string;
  status: ApplicationStatus;
  appliedAt: string;
  allowedTransitions: HrTargetStatus[];
  fullName: string | null;
  email: string | null;
  score: number;
  confidence: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  criteria: MatchCriterion[];
  limitations: string[];
  okfVersion: string;
}

export interface ApplicantRanking {
  jobId: string;
  items: RankedApplicant[];
  insufficientData: RankedApplicant[];
  unscored: { applicationId: string; status: ApplicationStatus; appliedAt: string; fullName: string | null; email: string | null }[];
  label: string;
}

/** GET /companies/me/interviews — interview entity with its application and job (InterviewsService.listForCompany). */
export interface CompanyInterview extends Interview {
  candidateName: string | null;
  application: { id: string; status: ApplicationStatus; jobId: string; job: { id: string; title: string } };
}
