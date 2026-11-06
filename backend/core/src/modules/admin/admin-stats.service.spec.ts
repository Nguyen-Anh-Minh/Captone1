import { dailySeries } from './admin-stats.service';

describe('dailySeries', () => {
  it('returns one zero-filled point per UTC day, oldest first', () => {
    const series = dailySeries(3, [{ day: '2026-11-05', total: 2 }], [{ day: '2026-11-04', total: 5 }], new Date('2026-11-05T20:00:00Z'));
    expect(series).toEqual([
      { day: '2026-11-03', newUsers: 0, newApplications: 0 },
      { day: '2026-11-04', newUsers: 0, newApplications: 5 },
      { day: '2026-11-05', newUsers: 2, newApplications: 0 },
    ]);
  });
});
