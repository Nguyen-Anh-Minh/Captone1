/**
 * Sectors (ADR-0008, BUSINESS_RULES §3a). Pure: no Nest or TypeORM imports.
 * Since migration 0031 the list lives in table `industries` (Admin adds industries without code change);
 * SECTORS below is only the fallback when that table cannot be read.
 * The platform serves every sector; a CV is matched against jobs of its own sector(s) only, so a doctor's CV is never
 * ranked against IT jobs. The sector names are also the job fields employers pick (migration 0028 maps older fields).
 */
export const SECTORS = [
  'Công nghệ thông tin',
  'Y tế - Dược',
  'Kinh doanh - Marketing',
  'Kế toán - Tài chính',
  'Giáo dục - Đào tạo',
  'Kỹ thuật - Xây dựng',
  'Thiết kế - Sáng tạo',
  'Nhân sự - Hành chính',
  'Luật - Pháp lý',
  'Du lịch - Nhà hàng - Khách sạn',
] as const;

/** A sector counts for a CV when at least this share of its sector-specific skills belong to it. [TO BE CONFIRMED] */
export const SECTOR_MIN_SHARE = 0.3;

export type SectorSource = 'CV' | 'PROFILE';

export interface StudentSectors {
  /** Best first. Empty = unknown: nothing is recommended rather than jobs of a random sector. */
  sectors: string[];
  /** CV = from the CV's skills; PROFILE = the CV names no sector skill, so the profile's "Lĩnh vực" is used. */
  source: SectorSource | null;
}

/**
 * Sectors of a CV from the sectors of its skills (null = a skill useful in every sector, e.g. Communication, Excel:
 * it never decides the sector). The CV is the evidence; the profile field only fills in when the CV has none, so a
 * student whose profile says "Công nghệ thông tin" but who uploads a doctor's CV gets medical jobs.
 */
export function pickSectors(skillSectors: (string | null)[], profileSector: string | null): StudentSectors {
  const counts = new Map<string, number>();
  for (const s of skillSectors) if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return profileSector ? { sectors: [profileSector], source: 'PROFILE' } : { sectors: [], source: null };
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = ranked[0][1];
  const sectors = ranked.filter(([, n]) => n === top || n / total >= SECTOR_MIN_SHARE).map(([s]) => s);
  return { sectors, source: 'CV' };
}
