import type { CvHighlights } from '../types';

type Experience = CvHighlights['experience'][number];

/**
 * When the AI layout of a CV is off (`source: 'RULES'`, e.g. LLM_ALLOW_CV_CONTENT=false), the rule-based reader returns
 * every PRINTED LINE of a section as its own item, so one job with wrapped sentences shows as ten "experiences".
 * This only regroups what is shown — the words are the CV's own, nothing is added, removed or reworded:
 *  1. a line that starts with a lowercase letter continues the previous line (a sentence wrapped in the PDF);
 *  2. short lines without end punctuation are headings (role, then company); sentences under them are its bullets.
 * Entries that already carry an organization, period or highlights (AI or a confirmed copy) are returned unchanged.
 */
export function joinWrappedLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (out.length && startsLowercase(line)) out[out.length - 1] = `${out[out.length - 1]} ${line}`;
    else out.push(line);
  }
  return out;
}

export function regroupExperience(items: Experience[]): Experience[] {
  const rawLines = items.every((x) => !x.organization && !x.period && x.highlights.length === 0);
  if (!rawLines || items.length < 2) return items;
  const lines = joinWrappedLines(items.map((x) => x.role));
  const result: Experience[] = [];
  let cur: Experience | null = null;
  for (const line of lines) {
    if (isHeading(line)) {
      if (cur && cur.highlights.length === 0 && cur.organization === null) { cur.organization = line; continue; }
      cur = { role: line, organization: null, period: null, highlights: [] };
      result.push(cur);
    } else {
      if (!cur) { cur = { role: line, organization: null, period: null, highlights: [] }; result.push(cur); continue; }
      cur.highlights.push(line);
    }
  }
  return result;
}

const END = /[.!?;:…]$/;
function isHeading(line: string) {
  return line.length <= 70 && !END.test(line);
}
function startsLowercase(line: string) {
  const c = line.charAt(0);
  return c !== c.toUpperCase() && c === c.toLowerCase();
}
