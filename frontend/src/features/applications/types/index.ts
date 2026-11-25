/** Shapes of GET /applications/me (ApplicationsService.mine on Core). Dates are ISO strings. */

export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface StatusHistoryEntry {
  id: number;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedBy: string;
  note: string | null;
  changedAt: string;
}

export interface MyApplication {
  id: string;
  jobId: string;
  cvVersionId: string;
  coverLetter: string | null;
  status: ApplicationStatus;
  matchScore: number | null;
  appliedAt: string;
  updatedAt: string;
  job: {
    id: string;
    title: string;
    jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
    location: string;
    isRemote: boolean;
    salaryMin: number | null;
    salaryMax: number | null;
    company: { id: string; name: string };
  };
  history: StatusHistoryEntry[];
  /** From the Core status machine (BE-2): show the "Rút đơn" button only when true. */
  canWithdraw: boolean;
}

/** GET /students/me/interviews (BE-2, HR-09). */
export interface MyInterview {
  id: string;
  scheduledAt: string;
  durationMin: number;
  mode: 'ONLINE' | 'ONSITE';
  locationOrLink: string | null;
  note: string | null;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'DONE';
  cancelReason: string | null;
  application: { id: string; status: ApplicationStatus };
  job: { id: string; title: string };
  company: { id: string; name: string; logoUrl: string | null };
}

/** Filter tabs of the "Đơn ứng tuyển" screen (Figma frame 8). */
export type ApplicationFilter = 'ALL' | 'PROCESSING' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';
