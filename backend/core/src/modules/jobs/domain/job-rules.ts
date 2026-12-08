import { createHash } from 'crypto';
import type { JobStatus } from '../entities/job-posting.entity';

/** Job posting rules (BUSINESS_RULES §3). No Nest or TypeORM imports. */

export interface JobContent {
  title: string;
  description: string;
  requirements: string;
  experienceMonths?: number | null;
  field?: string;
  skills: { skillId: number; requirement: string; minProficiency?: number | null }[];
  qualifications?: { kind: string; name: string; requirement: string }[];
}

/** Changes whenever JD text or skills change -> invalidates cached OKF results (Design §3.4). */
/** Job levels (job_postings.job_type, migration 0022). */
export const JOB_TYPES = ['INTERNSHIP', 'FRESHER', 'PART_TIME', 'JUNIOR', 'MIDDLE', 'SENIOR'] as const;
export type JobType = (typeof JOB_TYPES)[number];

export function contentHash(job: JobContent): string {
  // Everything the match reads from the job is in the hash (ADR-06): a changed minimum level, field or
  // qualification must not keep serving the score computed for the old requirements.
  const skills = [...job.skills].sort((a, b) => a.skillId - b.skillId)
    .map((s) => `${s.skillId}:${s.requirement}:${s.minProficiency ?? ''}`);
  const quals = (job.qualifications ?? []).map((q) => `${q.kind}:${q.name.toLowerCase()}:${q.requirement}`).sort();
  return createHash('sha256')
    .update(JSON.stringify([job.title, job.description, job.requirements, job.experienceMonths ?? 0, skills,
      job.field ?? '', quals]))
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

/** Vietnam has no DST: UTC+7 all year. */
const VN_OFFSET_MS = 7 * 3_600_000;
export const DEFAULT_JOB_DAYS = 30;
export const MAX_JOB_DAYS = 365;

/**
 * Deadline of a job (s43). `day` = YYYY-MM-DD chosen by HR: the job stays open through that whole day in Vietnam and
 * closes at 00:00 of the next day (Vietnam time), stored in UTC. Omitted: DEFAULT_JOB_DAYS from today.
 * Returns an error message instead of a date when the day is in the past or more than MAX_JOB_DAYS ahead.
 */
export function jobDeadline(day: string | undefined, now = new Date()): Date | string {
  const todayVn = new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
  const chosen = day ?? new Date(Date.parse(`${todayVn}T00:00:00Z`) + DEFAULT_JOB_DAYS * 86_400_000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}/.test(chosen) || Number.isNaN(Date.parse(`${chosen.slice(0, 10)}T00:00:00Z`))) return 'Hạn nộp không hợp lệ.';
  const d = chosen.slice(0, 10);
  if (d < todayVn) return 'Hạn nộp phải từ hôm nay trở đi.';
  if (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${todayVn}T00:00:00Z`) > MAX_JOB_DAYS * 86_400_000) {
    return `Hạn nộp tối đa ${MAX_JOB_DAYS} ngày kể từ hôm nay.`;
  }
  return new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000 - VN_OFFSET_MS); // next day 00:00 in Vietnam, as UTC
}
