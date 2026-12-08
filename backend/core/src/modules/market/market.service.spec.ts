import { MarketService } from './market.service';

const row = (skill: string, label: string, share: number, relativeChange = 0) => ({
  skill, sector: 'Công nghệ thông tin', inDictionary: true, label, relativeChange,
  series: [{ period: '2026-01-05', share, postings: 10, total: 100 }],
});

function service(haveSkills: string[]) {
  const calls: string[] = [];
  const ai = {
    get: async (path: string) => {
      calls.push(path);
      if (path.includes('/trends')) {
        return { granularity: 'week', periods: ['2026-01-05'], datasets: [], emerging: [], declining: [],
          rising: [row('Docker', 'RISING', 0.2, 0.5), row('React', 'RISING', 0.3, 0.4), row('Go', 'RISING', 0.05, 0.3)],
          top: [row('React', 'RISING', 0.3), row('Java', 'STABLE', 0.25)] };
      }
      return { forecasts: { Docker: { status: 'OK' }, Go: { status: 'INSUFFICIENT' } } };
    },
  };
  const profiles = { get: async () => ({ cvSourceVersionId: 'cv-1', field: null, skills: haveSkills.map((name) => ({ name })) }) };
  const jobs = { studentSectors: async () => ({ sectors: ['Công nghệ thông tin'], source: 'CV' }) };
  const cvs = { latestParsedVersionId: async () => null };
  return { svc: new MarketService(ai as never, profiles as never, jobs as never, cvs as never), calls };
}

describe('MarketService.forMe (OBJ-09/10 for one candidate)', () => {
  it('suggests rising skills of the candidate sector that the profile lacks, each with its forecast', async () => {
    const { svc, calls } = service(['react', 'Java']);
    const out = await svc.forMe('u1');
    expect(out.sector).toBe('Công nghệ thông tin');
    expect(out.suggestions.map((s) => s.skill)).toEqual(['Docker', 'Go']);
    expect(out.suggestions[0].forecast).toEqual({ status: 'OK' });
    expect(out.inDemandYouHave.map((r) => r.skill)).toEqual(['React', 'Java']);
    expect(calls[0]).toContain('sector=C%C3%B4ng+ngh%E1%BB%87+th%C3%B4ng+tin');
    expect(calls[1]).toContain('skills=Docker%2CGo');
  });

  it('does not ask for forecasts when nothing is left to suggest', async () => {
    const { svc, calls } = service(['Docker', 'React', 'Go']);
    const out = await svc.forMe('u1');
    expect(out.suggestions).toHaveLength(0);
    expect(calls).toHaveLength(1);
  });
});
