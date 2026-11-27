import { dailySeries, monotonicFunnel, parsePeriod, periodStart } from './hr-dashboard';

describe('hr-dashboard rules', () => {
  const today = new Date('2026-11-27T10:00:00Z');

  it('accepts only 7, 30 or 90 days, else 30', () => {
    expect(parsePeriod('7')).toBe(7);
    expect(parsePeriod(90)).toBe(90);
    expect(parsePeriod('365')).toBe(30);
    expect(parsePeriod(undefined)).toBe(30);
  });

  it('fills every day of the period, oldest first', () => {
    const s = dailySeries([{ day: '2026-11-26', count: 3 }, { day: '2026-11-27T00:00:00.000Z', count: 1 }], 3, today);
    expect(s).toEqual([{ day: '2026-11-25', count: 0 }, { day: '2026-11-26', count: 3 }, { day: '2026-11-27', count: 1 }]);
  });

  it('period start is midnight UTC days-1 before today', () => {
    expect(periodStart(7, today).toISOString()).toBe('2026-11-21T00:00:00.000Z');
  });

  it('funnel never grows from one stage to the next', () => {
    expect(monotonicFunnel({ applied: 5, reviewed: 7, interviewed: 9, hired: 1, rejected: 2 }))
      .toEqual({ applied: 5, reviewed: 5, interviewed: 5, hired: 1, rejected: 2 });
  });
});
