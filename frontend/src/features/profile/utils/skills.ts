import type { StudentSkill } from '../types';

export function formatYears(years: string | null): string | null {
  if (years == null) return null;
  const n = Number(years);
  return Number.isFinite(n) && n > 0 ? `${n} năm` : null;
}
