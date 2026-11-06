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
