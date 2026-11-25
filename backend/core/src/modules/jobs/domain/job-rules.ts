import { createHash } from 'crypto';
import type { JobStatus } from '../entities/job-posting.entity';

/** Job posting rules (BUSINESS_RULES §3). No Nest or TypeORM imports. */

export interface JobContent {
  title: string;
  description: string;
  requirements: string;
  experienceMonths?: number | null;
  skills: { skillId: number; requirement: string }[];
}

/** Changes whenever JD text or skills change -> invalidates cached OKF results (Design §3.4). */
/** Job levels (job_postings.job_type, migration 0022). */
export const JOB_TYPES = ['INTERNSHIP', 'FRESHER', 'PART_TIME', 'JUNIOR', 'MIDDLE', 'SENIOR'] as const;
export type JobType = (typeof JOB_TYPES)[number];

export function contentHash(job: JobContent): string {
  const skills = [...job.skills].sort((a, b) => a.skillId - b.skillId).map((s) => `${s.skillId}:${s.requirement}`);
  return createHash('sha256')
    .update(JSON.stringify([job.title, job.description, job.requirements, job.experienceMonths ?? 0, skills]))
    .digest('hex');
}

export function isJobOpen(job: { status: JobStatus; expiresAt: Date | null }, now = new Date()): boolean {
  return job.status === 'PUBLISHED' && (job.expiresAt == null || job.expiresAt > now);
}

export function isSalaryRangeValid(min?: number | null, max?: number | null): boolean {
  return min == null || max == null || min <= max;
}

/** Only a content change of a live posting needs re-embedding / cache invalidation. */
export function needsUpdateEvent(status: JobStatus, oldHash: string, newHash: string): boolean {
  return status === 'PUBLISHED' && oldHash !== newHash;
}
