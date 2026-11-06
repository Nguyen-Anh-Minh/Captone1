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

/** Shape của GET /jobs/:id (JobsService.findOne — kèm company và skills.skill). */
export interface JobDetail extends JobSummary {
  description: string;
  requirements: string;
  benefits: string | null;
  experienceMonths: number | null;
  company: {
    id: string;
    name: string;
    industry: string | null;
    location: string | null;
    website: string | null;
    description: string | null;
  };
  skills: {
    skillId: number;
    requirement: 'REQUIRED' | 'PREFERRED';
    minProficiency: number | null;
    skill: { id: number; canonicalName: string };
  }[];
}
