/**
 * HR dashboard rules (BUSINESS_RULES §5c). Pure: no Nest or TypeORM imports.
 * The AI score is decision support only: "phù hợp" counts applications whose advisory score reaches GOOD_FIT_SCORE,
 * it never hides or rejects anyone.
 */
export { GOOD_FIT_SCORE } from '../../jobs/domain/fit';
export const DASHBOARD_PERIODS = [7, 30, 90] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

export function parsePeriod(raw: unknown): DashboardPeriod {
  const n = Number(raw);
  return (DASHBOARD_PERIODS as readonly number[]).includes(n) ? (n as DashboardPeriod) : 30;
}

/** UTC day key "YYYY-MM-DD". */
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** One point per day of the period (oldest first), days without applications included with 0. */
export function dailySeries(rows: { day: string; count: number }[], days: number, today: Date): { day: string; count: number }[] {
  const byDay = new Map(rows.map((r) => [r.day.slice(0, 10), Number(r.count)]));
  const out: { day: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    out.push({ day: dayKey(d), count: byDay.get(dayKey(d)) ?? 0 });
  }
  return out;
}

/** Start of the period: midnight UTC, `days - 1` days before today (so 7 = today and the 6 days before). */
export function periodStart(days: number, today: Date): Date {
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1)));
}

export interface FunnelCounts { applied: number; reviewed: number; interviewed: number; hired: number; rejected: number }

/** Funnel stages always shrink or stay equal (a later stage can never exceed an earlier one). */
export function monotonicFunnel(c: FunnelCounts): FunnelCounts {
  const interviewed = Math.min(c.interviewed, c.reviewed, c.applied);
  return {
    applied: c.applied,
    reviewed: Math.min(c.reviewed, c.applied),
    interviewed,
    hired: Math.min(c.hired, c.applied),
    rejected: Math.min(c.rejected, c.applied),
  };
}
