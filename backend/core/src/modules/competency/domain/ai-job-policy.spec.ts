import { FAILURE_HOLD_MS, jobDecision, STALE_PENDING_MS } from './ai-job-policy';

const now = new Date('2026-11-20T10:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);
const job = (status: 'PENDING' | 'DONE' | 'FAILED', ageMs: number) => ({ status, createdAt: ago(ageMs), updatedAt: ago(ageMs) });

describe('jobDecision', () => {
  it('requests when nothing was asked yet', () => expect(jobDecision(null, now)).toBe('REQUEST'));
  it('waits for a recent pending job', () => expect(jobDecision(job('PENDING', 60_000), now)).toBe('WAIT'));
  it('asks again when a pending job is lost', () => expect(jobDecision(job('PENDING', STALE_PENDING_MS + 1), now)).toBe('REQUEST'));
  it('reports a fresh failure instead of calling the model again', () =>
    expect(jobDecision(job('FAILED', 10_000), now)).toBe('REPORT_FAILURE'));
  it('allows a new try once the failure is older', () => expect(jobDecision(job('FAILED', FAILURE_HOLD_MS + 1), now)).toBe('REQUEST'));
  it('asks again when a done job left no result', () => expect(jobDecision(job('DONE', 1000), now)).toBe('REQUEST'));
});
