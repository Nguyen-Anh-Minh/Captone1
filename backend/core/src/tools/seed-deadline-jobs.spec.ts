import { jobDeadline } from '../modules/jobs/domain/job-rules';
import { DRAFTS } from './seed-deadline-jobs';

describe('seed-deadline-jobs (s43 demo)', () => {
  it('posts one job closing 10/12/2026 and one closing 30/12/2026, hidden from 00:00 Vietnam the next day', () => {
    const now = new Date('2026-12-08T05:00:00Z');
    expect(DRAFTS.map((d) => d.deadline)).toEqual(['2026-12-10', '2026-12-30']);
    expect(DRAFTS.map((d) => (jobDeadline(d.deadline, now) as Date).toISOString()))
      .toEqual(['2026-12-10T17:00:00.000Z', '2026-12-30T17:00:00.000Z']);
  });
  it('every draft has required skills and distinct titles', () => {
    for (const d of DRAFTS) expect(d.skills.some(([, r]) => r === 'REQUIRED')).toBe(true);
    expect(new Set(DRAFTS.map((d) => d.title)).size).toBe(DRAFTS.length);
  });
});
