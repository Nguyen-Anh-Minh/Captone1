/**
 * Candidate Portal (2026-11-28, PO request 4): the old "Skill Level" display was removed, but job texts written
 * before that (demo jobs of migration 0026 and some HR postings) still end requirement lines with "(level 1/5)".
 * The text itself is HR data and stays untouched in the database; only the candidate-facing rendering drops the
 * suffix. Job seniority (Intern, Fresher, Junior…) and assessment results are NOT affected.
 */
const LEGACY_LEVEL = /\s*[([]\s*(?:level|lvl|cấp độ|mức)\s*\d\s*\/\s*5\s*[)\]]/gi;

export function stripLegacyLevel(text: string): string {
  return text.replace(LEGACY_LEVEL, '').replace(/[ \t]+$/gm, '');
}
