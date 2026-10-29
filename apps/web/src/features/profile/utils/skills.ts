import type { CatalogSkill, StudentSkill } from '../types';

export const PROFICIENCY_LABEL: Record<number, string> = {
  1: 'Mới bắt đầu',
  2: 'Cơ bản',
  3: 'Khá',
  4: 'Tốt',
  5: 'Thành thạo',
};

/** Catalog skills the student has not added yet, alphabetically. */
export function addableSkills(catalog: CatalogSkill[], mine: StudentSkill[]): CatalogSkill[] {
  const owned = new Set(mine.map((s) => s.id));
  return catalog.filter((s) => !owned.has(s.id)).sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));
}

export function formatYears(years: string | null): string | null {
  if (years == null) return null;
  const n = Number(years);
  return Number.isFinite(n) && n > 0 ? `${n} năm` : null;
}
