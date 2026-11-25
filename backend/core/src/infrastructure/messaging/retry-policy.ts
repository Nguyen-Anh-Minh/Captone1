/**
 * Retry policy of Core consumers (CV_PIPELINE_PLAN P4), same schedule as the AI Service: a failed message waits
 * 30 s, 2 min, then 10 min in a TTL queue that dead-letters back to the main queue, then goes to the DLQ.
 * Core handlers are idempotent, so every failure is retried; the usual cause is the AI Service or MySQL
 * being briefly unavailable.
 */
export const RETRY_DELAYS_MS = [30_000, 120_000, 600_000] as const;
export const RETRY_HEADER = 'x-retry-count';

export const retryQueueName = (queue: string, attempt: number) => `${queue}.retry.${RETRY_DELAYS_MS[attempt - 1] / 1000}s`;

/** Attempt number (1-based) of the next retry, or null once the schedule is used up. */
export function nextRetry(retriesSoFar: unknown): number | null {
  const done = Number(retriesSoFar ?? 0);
  const n = Number.isFinite(done) && done >= 0 ? Math.floor(done) : 0;
  return n < RETRY_DELAYS_MS.length ? n + 1 : null;
}
