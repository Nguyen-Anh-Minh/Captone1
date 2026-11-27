import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EmployerDashboardService } from './employer-dashboard.service';

/** ds.query answered by the first SQL fragment that matches. */
const fakeDs = (answers: [string, unknown[]][]) => ({
  query: jest.fn(async (sql: string) => answers.find(([frag]) => sql.includes(frag))?.[1] ?? []),
}) as unknown as DataSource & { query: jest.Mock };

const company = [{ id: 'c1', name: 'Co', logoUrl: null, industry: 'IT', verificationStatus: 'VERIFIED' }];

describe('EmployerDashboardService', () => {
  const now = new Date('2026-11-27T10:00:00Z');

  it('builds KPIs, a monotonic funnel and one point per day', async () => {
    const ds = fakeDs([
      ['FROM companies', company],
      ['AS pending', [{ open: '3', pending: '1', total: '5' }]],
      ['GROUP BY a.status', [{ status: 'SUBMITTED', n: '4' }, { status: 'ACCEPTED', n: '2' }, { status: 'REJECTED', n: '1' }]],
      ['AS fresh', [{ fresh: '5', goodFit: '2' }]],
      ['AS interviewed', [{ applied: '5', reviewed: '3', interviewed: '4', hired: '2', rejected: '1' }]],
      ['GROUP BY day', [{ day: '2026-11-26', count: '2' }]],
      ['SELECT COUNT(*) AS n FROM interviews', [{ n: '6' }]],
      ['ORDER BY i.scheduled_at', [{ id: 'i1' }]],
      ['ORDER BY j.created_at', [{ id: 'j1', applicationCount: '3', newApplicationCount: '1', goodFitCount: '1' }]],
      ['ORDER BY a.match_score DESC', [{ id: 'a1', matchScore: '88' }]],
      ['UNION ALL', [{ kind: 'APPLIED' }]],
    ]);
    const out = await new EmployerDashboardService(ds).dashboard('hr1', 7, now);
    expect(out.kpis).toMatchObject({ openJobs: 3, pendingJobs: 1, totalApplications: 7, newApplications: 5, goodFitApplications: 2,
      upcomingInterviews: 6, hired: 2, awaitingReview: 4 });
    expect(out.funnel).toEqual({ applied: 5, reviewed: 3, interviewed: 3, hired: 2, rejected: 1 });
    expect(out.timeline).toHaveLength(7);
    expect(out.timeline.find((d) => d.day === '2026-11-26')?.count).toBe(2);
    expect(out.recentJobs[0]).toMatchObject({ applicationCount: 3, goodFitCount: 1 });
    expect(out.topCandidates[0].matchScore).toBe(88);
  });

  it('404 when the HR account has no company', async () => {
    await expect(new EmployerDashboardService(fakeDs([])).dashboard('hr1', 30, now)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists applicants with filters, escapes LIKE and never shows withdrawn ones', async () => {
    const ds = fakeDs([
      ['FROM companies', company],
      ['SELECT COUNT(*) AS total', [{ total: '1' }]],
      ['ORDER BY', [{ id: 'a1', status: 'UNDER_REVIEW', matchScore: '71' }]],
    ]);
    const out = await new EmployerDashboardService(ds).applications('hr1', { q: '50%_x', status: 'UNDER_REVIEW', size: 20 });
    const [sql, args] = ds.query.mock.calls.find(([s]: [string]) => s.includes('LIMIT ? OFFSET ?'))!;
    expect(sql).toContain(`a.status <> 'WITHDRAWN'`);
    expect(args).toEqual(['c1', 'UNDER_REVIEW', '%50\\%\\_x%', '%50\\%\\_x%', '%50\\%\\_x%', 20, 0]);
    expect(out.items[0]).toMatchObject({ matchScore: 71, allowedTransitions: ['INTERVIEW', 'ACCEPTED', 'REJECTED'] });
    expect(out.total).toBe(1);
  });
});
