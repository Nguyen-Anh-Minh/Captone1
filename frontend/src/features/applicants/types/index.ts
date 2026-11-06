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
