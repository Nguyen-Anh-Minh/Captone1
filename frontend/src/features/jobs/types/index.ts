/** Shapes of GET /jobs, GET /jobs/:id, GET /home/summary (Core jobs) and the student calls made from job pages. */
import type { PreferenceFit } from '@/components/sc/preference-fit';
import type { MatchCriterion, MatchExplanation } from '@/types/match';
export type JobType = 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';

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
  company: { id: string; name: string; logoUrl?: string | null };
  /** PLATFORM = nhà tuyển dụng đăng trên SCIP; DATASET = tin thật từ bộ dữ liệu công khai (không ứng tuyển qua SCIP). */
  origin?: 'PLATFORM' | 'DATASET';
  sourceName?: string | null;
  sourceUrl?: string | null;
  /** s43: row number of the posting in the dataset file (0-based, as the dataset viewer counts it). */
  sourceRow?: number | null;
  /** s43: jobs stop being listed at this instant (00:00 Vietnam the day after the last day to apply); null = no deadline. */
  expiresAt?: string | null;
}

export type JobSort = 'newest' | 'salary';

/** Query of GET /jobs (Core JobQuery). */
export interface JobQuery {
  q?: string;
  field?: string;
  /** Nhóm ngành (ADR-0008): gồm mọi ngành con thuộc nhóm, vd. "Công nghệ thông tin" gồm cả "Thiết bị di động". */
  sector?: string;
  location?: string;
  jobType?: JobType;
  salaryMin?: number;
  salaryMax?: number;
  companyId?: string;
  origin?: 'PLATFORM' | 'DATASET';
  sort?: JobSort;
  page?: number;
  size?: number;
}

/** Shape của GET /jobs/:id (JobsService.detail — kèm company và skills.skill). */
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
    logoUrl?: string | null;
  };
  skills: {
    skillId: number;
    requirement: 'REQUIRED' | 'PREFERRED';
    minProficiency: number | null;
    skill: { id: number; canonicalName: string };
  }[];
}

/** GET /home/summary (BE-2). */
export interface TopCompany {
  id: string;
  name: string;
  logoUrl: string | null;
  industry: string | null;
  location: string | null;
  openJobs: number;
}

export interface HomeSummary {
  totalJobs: number;
  fields: { field: string; jobCount: number }[];
  /** 10 nhóm ngành (ADR-0008) kèm số tin đang mở, nhiều tin trước; nhóm chưa có tin vẫn có với jobCount 0. */
  sectors: { sector: string; jobCount: number }[];
  topCompanies: TopCompany[];
}

/** CV versions the student can apply with (GET /cvs, flattened). */
export type ParseStatus = 'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED';

export interface ApplyCvOption {
  versionId: string;
  label: string;
  parseStatus: ParseStatus;
  createdAt: string | null;
}

/** GET /match?cvVersionId&jobId (Core match → AI service). */
export type MatchResult =
  | { status: 'PROCESSING' | 'NO_RESULT' | 'FAILED'; message?: string }
  | ({
      status: 'SUCCESS';
      displayScore: number;
      matchedSkills: string[];
      missingSkills: string[];
      /** OKF explanation: one entry per job skill (+ experience, field...). */
      factors?: MatchFactor[];
      /** 0–1: how much of the evidence comes from assessed (verified) levels. */
      confidence?: number | null;
      okfVersion?: string | null;
      label?: string;
      /** okf-2: criteria with weight, range and contribution (absent on an older AI Service). */
      criteria?: MatchCriterion[];
      limitations?: string[];
      /** What the student wants vs the job (Core), shown apart from the score. */
      preferenceFit?: PreferenceFit | null;
    } & Partial<MatchExplanation>);

export interface MatchFactor {
  type: 'skill' | 'skill_missing' | 'experience' | 'field' | 'penalty' | string;
  label: string;
  value: number;
  skill?: string;
  via?: string;
  path?: string;
  levelSource?: 'ASSESSED' | 'DECLARED' | 'CV';
  requirement?: 'REQUIRED' | 'PREFERRED';
}

/** Skill to learn, from the student's roadmap (GET /students/me/roadmap, BE-1). */
export interface SkillGap {
  skillName: string;
  /** Learning progress 0–100 (COMPLETED = 100, IN_PROGRESS = 50). */
  progress: number;
}
