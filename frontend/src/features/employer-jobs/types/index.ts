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
  /** Structured degree / major / certificate / licence requirements (migration 0030). */
  qualifications?: JobQualification[];
  /** GET /companies/me/jobs only (BE-2): applications excluding WITHDRAWN / still SUBMITTED. */
  applicationCount?: number;
  newApplicationCount?: number;
  /** Applications whose advisory AI score reaches GOOD_FIT_SCORE (Core jobs/domain/fit.ts). */
  goodFitCount?: number;
}

export type QualificationKind = 'DEGREE' | 'MAJOR' | 'CERTIFICATION' | 'LICENSE';
export interface JobQualification { kind: QualificationKind; name: string; requirement: SkillRequirement }

export const QUALIFICATION_KIND_LABEL: Record<QualificationKind, string> = {
  DEGREE: 'Bằng cấp tối thiểu', MAJOR: 'Chuyên ngành', CERTIFICATION: 'Chứng chỉ', LICENSE: 'Giấy phép hành nghề',
};
/** Same order as Core DEGREE_LEVELS (jobs/domain/qualifications.ts). */
export const DEGREE_LEVELS = ['VOCATIONAL', 'COLLEGE', 'BACHELOR', 'MASTER', 'DOCTORATE'] as const;
export const DEGREE_LABEL: Record<(typeof DEGREE_LEVELS)[number], string> = {
  VOCATIONAL: 'Trung cấp', COLLEGE: 'Cao đẳng', BACHELOR: 'Đại học', MASTER: 'Thạc sĩ', DOCTORATE: 'Tiến sĩ',
};
/** JobDto: at most 15 qualifications. */
export const MAX_JOB_QUALIFICATIONS = 15;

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
  /** Not sent = keep; [] = clear; a list replaces them (Core JobsService.update). */
  qualifications?: JobQualification[];
  /** s43: last day to apply, YYYY-MM-DD (Vietnam). Not sent = Core keeps it (edit) or uses 30 days (new). */
  expiresAt?: string;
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
