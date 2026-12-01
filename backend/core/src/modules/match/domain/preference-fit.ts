/**
 * Preference fit (M8, BUSINESS_RULES: professional fit and preferences are shown separately). OKF scores professional
 * fit only and never sees preferences (okf/engine.py); this compares what the student WANTS (profile location and
 * field) with the job, as plain labels. It never changes the OKF score or the ranking.
 */
export type LocationFit = 'MATCH' | 'REMOTE' | 'OTHER' | 'UNKNOWN';
export type FieldFit = 'MATCH' | 'OTHER' | 'UNKNOWN';

export interface PreferenceFit {
  location: LocationFit;
  field: FieldFit;
  /** What the comparison used, so the UI can say "bạn muốn Đà Nẵng". */
  wanted: { location: string | null; field: string | null };
}

const ALIASES: [RegExp, string][] = [
  [/\b(tp ?hcm|hcm|sai gon|saigon|thanh pho ho chi minh|ho chi minh city)\b/g, 'ho chi minh'],
  [/\b(hn|hanoi)\b/g, 'ha noi'],
  [/\b(dn|danang)\b/g, 'da nang'],
];

/** Lower case, no Vietnamese diacritics, no "TP." / "Thành phố" / "Tỉnh", common city aliases folded. */
export function normalisePlace(raw: string): string {
  let s = raw.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
  s = s.replace(/[.,;/()-]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, to] of ALIASES) s = s.replace(re, to);
  s = s.replace(/\b(thanh pho|tp|tinh|city)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return s;
}

const normaliseField = (raw: string) =>
  raw.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

export function preferenceFit(
  wanted: { location: string | null; field: string | null },
  job: { location: string | null; isRemote: boolean; field: string | null },
): PreferenceFit {
  let location: LocationFit = 'UNKNOWN';
  if (job.isRemote) location = 'REMOTE';
  else if (wanted.location?.trim() && job.location?.trim()) {
    const w = normalisePlace(wanted.location);
    const j = normalisePlace(job.location);
    location = w && j && (j.includes(w) || w.includes(j)) ? 'MATCH' : 'OTHER';
  }
  let field: FieldFit = 'UNKNOWN';
  if (wanted.field?.trim() && job.field?.trim()) field = normaliseField(wanted.field) === normaliseField(job.field) ? 'MATCH' : 'OTHER';
  return { location, field, wanted: { location: wanted.location?.trim() || null, field: wanted.field?.trim() || null } };
}
