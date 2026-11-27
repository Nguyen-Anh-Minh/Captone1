/**
 * Structured job qualifications (migration 0030). Pure rules, no Nest/TypeORM.
 * Only job-related qualifications exist as kinds: there is no way to require an age, gender, ethnicity, religion,
 * photo or other personal attribute (MASTER PROMPT §28, BUSINESS_RULES §3).
 */
export const QUALIFICATION_KINDS = ['DEGREE', 'MAJOR', 'CERTIFICATION', 'LICENSE'] as const;
export type QualificationKind = (typeof QUALIFICATION_KINDS)[number];

/** Minimum degree, lowest first; the AI engine uses the same order (okf/engine.py DEGREE_ORDER). */
export const DEGREE_LEVELS = ['VOCATIONAL', 'COLLEGE', 'BACHELOR', 'MASTER', 'DOCTORATE'] as const;
export type DegreeLevel = (typeof DEGREE_LEVELS)[number];

export interface QualificationInput {
  kind: QualificationKind;
  name: string;
  requirement: 'REQUIRED' | 'PREFERRED';
}

/**
 * Trimmed, de-duplicated list, or an error message: one DEGREE at most and its name must be a known level;
 * other names are free text of 2-200 characters (they are matched against the CV, never shown as a fact).
 */
export function normalizeQualifications(items: QualificationInput[] | undefined): QualificationInput[] | string {
  const out: QualificationInput[] = [];
  const seen = new Set<string>();
  for (const item of items ?? []) {
    const name = item.name.trim().replace(/\s+/g, ' ');
    if (item.kind === 'DEGREE' && !(DEGREE_LEVELS as readonly string[]).includes(name)) {
      return `Bằng cấp tối thiểu phải là một trong: ${DEGREE_LEVELS.join(', ')}.`;
    }
    if (name.length < 2 || name.length > 200) return 'Tên yêu cầu phải từ 2 đến 200 ký tự.';
    const key = `${item.kind}:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: item.kind, name, requirement: item.requirement });
  }
  if (out.filter((q) => q.kind === 'DEGREE').length > 1) return 'Chỉ khai báo một bằng cấp tối thiểu.';
  return out;
}
