/** Shapes of GET /jobs (JobsService.search on Core). */
export type JobType = 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';

export interface JobSummary {
  id: string;
  title: string;
  jobType: JobType;
  field: string;
  location: string;
  isRemote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  publishedAt: string | null;
  company: { id: string; name: string };
}

export interface JobQuery {
  q?: string;
  page?: number;
}
