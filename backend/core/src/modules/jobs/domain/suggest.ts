/** Pure helpers of the search suggestions (GET /search/suggest). */
export const SUGGEST_MAX_LEN = 60;

/** Trimmed, single-spaced, at most SUGGEST_MAX_LEN characters; '' when too short to suggest anything. */
export function normalizeSuggestQuery(raw: unknown): string {
  const q = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, SUGGEST_MAX_LEN);
  return q.length >= 1 ? q : '';
}

/** LIKE pattern with %, _ and \ escaped (MySQL default escape character). */
export function likeEscape(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface SuggestSkill { id: number; name: string; openJobs: number; related: string[] }
export interface SuggestJob { id: string; title: string; company: string; location: string | null }
export interface SuggestCompany { id: string; name: string; openJobs: number }
export interface SuggestCareer { id: number; name: string; industry: string; skills: string[] }
export interface DiscoverJob { id: string; title: string; company: string; location: string | null; salaryMin: number | null; salaryMax: number | null }
/** Search box focused, nothing typed yet (GET /search/discover). */
export interface Discover {
  keywords: { term: string; openJobs: number; kind: 'SKILL' | 'FIELD' }[];
  jobs: DiscoverJob[];
}
export interface Suggestions {
  query: string;
  skills: SuggestSkill[];
  jobs: SuggestJob[];
  companies: SuggestCompany[];
  careers: SuggestCareer[];
  /** "Tìm kiếm liên quan": related skills/roles from the ontology, without the words already shown. */
  related: string[];
}

/** Related terms: ontology neighbours of the skills and skills of the career roles, de-duplicated, query excluded. */
export function relatedTerms(q: string, skills: SuggestSkill[], careers: SuggestCareer[], max = 8): string[] {
  const seen = new Set([q.toLowerCase(), ...skills.map((s) => s.name.toLowerCase())]);
  const out: string[] = [];
  for (const term of [...skills.flatMap((s) => s.related), ...careers.flatMap((c) => [c.name, ...c.skills])]) {
    const k = term.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(term);
    if (out.length >= max) break;
  }
  return out;
}
