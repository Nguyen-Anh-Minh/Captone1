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
    jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';
    location: string;
    isRemote: boolean;
    salaryMin: number | null;
    salaryMax: number | null;
    company: { id: string; name: string };
  };
  history: StatusHistoryEntry[];
}

/** Filter tabs of the "Đơn ứng tuyển" screen (Figma frame 8). */
export type ApplicationFilter = 'ALL' | 'PROCESSING' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';
