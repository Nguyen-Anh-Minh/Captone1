/**
 * When Core asks the AI Service for background work (CV_PIPELINE_PLAN P3), what to do with the latest job for the
 * same thing. Pure: no Nest or TypeORM.
 */
export interface LatestJob {
  status: 'PENDING' | 'DONE' | 'FAILED';
  createdAt: Date;
  updatedAt: Date;
}

/** A job still pending after this long is considered lost (retries take at most ~13 min) and is asked again. */
export const STALE_PENDING_MS = 20 * 60_000;
/** A failure is reported to everyone asking within this window instead of spending another LLM call at once. */
export const FAILURE_HOLD_MS = 2 * 60_000;

export type JobDecision = 'WAIT' | 'REPORT_FAILURE' | 'REQUEST';

export function jobDecision(latest: LatestJob | null, now = new Date()): JobDecision {
  if (!latest) return 'REQUEST';
  if (latest.status === 'PENDING') return now.getTime() - latest.createdAt.getTime() < STALE_PENDING_MS ? 'WAIT' : 'REQUEST';
  if (latest.status === 'FAILED') return now.getTime() - latest.updatedAt.getTime() < FAILURE_HOLD_MS ? 'REPORT_FAILURE' : 'REQUEST';
  return 'REQUEST'; // DONE but the result is missing (e.g. deleted): ask again
}
