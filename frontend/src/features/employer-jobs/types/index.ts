/** Shapes of the employer job endpoints (Core jobs/employer-jobs.controller, dto/job.dto). */

export type JobType = 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
export type JobStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'CLOSED';
export type SkillRequirement = 'REQUIRED' | 'PREFERRED';

export interface EmployerJobSkill {
  jobId: string;
  skillId: number;
  requirement: SkillRequirement;
  minProficiency: number | null;
  skill: { id: number; canonicalName: string; category: string | null };
}

export interface EmployerJob {
  id: string;
  companyId: string;
  title: string;
  jobType: JobType;
  field: string;
  location: string;
  isRemote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  description: string;
  requirements: string;
  benefits: string | null;
  experienceMonths: number | null;
  status: JobStatus;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  skills: EmployerJobSkill[];
  /** GET /companies/me/jobs only (BE-2): applications excluding WITHDRAWN / still SUBMITTED. */
  applicationCount?: number;
  newApplicationCount?: number;
}

/** Body of POST /companies/me/jobs and PUT /companies/me/jobs/:id (JobDto). */
export interface JobInput {
  title: string;
  jobType: JobType;
  field: string;
  location: string;
  isRemote?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  description: string;
  requirements: string;
  benefits?: string;
  experienceMonths?: number;
  skills: { skillId: number; requirement: SkillRequirement; minProficiency?: number }[];
}

export interface CatalogSkill {
  id: number;
  canonicalName: string;
  category: string | null;
}

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  INTERNSHIP: 'Thực tập sinh',
  FRESHER: 'Fresher',
  PART_TIME: 'Bán thời gian',
  JUNIOR: 'Junior',
  MIDDLE: 'Middle',
  SENIOR: 'Senior',
};

/** Limit from JobDto (@ArrayMaxSize(30)). */
export const MAX_JOB_SKILLS = 30;
