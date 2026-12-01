/**
 * Pure rules of the knowledge base (docs/UNIVERSAL_CAREER_TAXONOMY.md). No I/O, unit-tested.
 * Nothing here knows any industry or skill by name: industries, nodes, skills and relations are data.
 */

export const NODE_KINDS = ['DOMAIN', 'SPECIALIZATION', 'JOB_FAMILY', 'JOB_ROLE'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];
export const RELATION_TYPES = ['IMPLIES', 'SIMILAR', 'PREREQUISITE'] as const;
export type RelationType = (typeof RELATION_TYPES)[number];
export const KNOWLEDGE_SOURCES = ['SEED', 'CURATED_AI', 'ADMIN'] as const;
export const SKILL_CATEGORIES = ['Domain', 'Tool', 'Framework', 'Language', 'Soft skill', 'Cloud'] as const;

/** How each stored relation is shown and scored (MASTER PROMPT ADDENDUM §5). */
export const RELATION_MEANING: Record<RelationType, { matchType: string; label: string; counts: string }> = {
  IMPLIES: { matchType: 'RELATED_SKILL', label: 'Kỹ năng liên quan', counts: 'bằng chứng một phần, cần xác minh' },
  SIMILAR: { matchType: 'TRANSFERABLE_SKILL', label: 'Có thể chuyển đổi', counts: 'nền tảng chuyển đổi, không phải phù hợp' },
  PREREQUISITE: { matchType: 'PREREQUISITE', label: 'Kỹ năng nền tảng', counts: 'chỉ dùng cho lộ trình học' },
};

/** Same folding as the AI skill normalizer (backend/ai/app/services/skill_normalizer.clean). */
export function foldKey(raw: string): string {
  const s = (raw ?? '').toLowerCase().replace(/đ/g, 'd').normalize('NFKD').replace(/\p{M}/gu, '');
  return s.replace(/[^a-z0-9+#. ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[ .]+$/, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1 closeness of two terms: max of edit similarity and word overlap, on folded keys. */
export function termSimilarity(a: string, b: string): number {
  const x = foldKey(a);
  const y = foldKey(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const edit = 1 - levenshtein(x, y) / Math.max(x.length, y.length);
  const wx = new Set(x.split(' '));
  const wy = new Set(y.split(' '));
  const inter = [...wx].filter((w) => wy.has(w)).length;
  const jaccard = inter / new Set([...wx, ...wy]).size;
  return Math.max(edit, jaccard);
}

export interface DictionaryEntry { skillId: number; name: string; aliases: string[] }
export interface DuplicatePair { a: { id: number; name: string }; b: { id: number; name: string }; reason: 'SAME_KEY' | 'SIMILAR_NAME'; similarity: number; via: string }

/**
 * Possible duplicates: two skills sharing a folded key (name or alias), or two names that are near-identical
 * (≥ 0.88 edit similarity, both ≥ 5 characters). Never merged automatically: Admin decides.
 */
export function findDuplicates(entries: DictionaryEntry[], threshold = 0.88): DuplicatePair[] {
  const out: DuplicatePair[] = [];
  const owner = new Map<string, DictionaryEntry>();
  const seen = new Set<string>();
  const add = (a: DictionaryEntry, b: DictionaryEntry, reason: DuplicatePair['reason'], similarity: number, via: string) => {
    const k = a.skillId < b.skillId ? `${a.skillId}:${b.skillId}` : `${b.skillId}:${a.skillId}`;
    if (a.skillId === b.skillId || seen.has(k)) return;
    seen.add(k);
    out.push({ a: { id: a.skillId, name: a.name }, b: { id: b.skillId, name: b.name }, reason, similarity, via });
  };
  for (const e of entries) {
    for (const term of [e.name, ...e.aliases]) {
      const k = foldKey(term);
      const other = owner.get(k);
      if (other) add(other, e, 'SAME_KEY', 1, term);
      else owner.set(k, e);
    }
  }
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (foldKey(a.name).length < 5 || foldKey(b.name).length < 5) continue;
      const x = foldKey(a.name);
      const y = foldKey(b.name);
      const s = 1 - levenshtein(x, y) / Math.max(x.length, y.length);
      if (s >= threshold) add(a, b, 'SIMILAR_NAME', Math.round(s * 100) / 100, `${a.name} ~ ${b.name}`);
    }
  }
  return out.sort((p, q) => q.similarity - p.similarity);
}

export interface Suggestion { skillId: number; name: string; similarity: number; kind: 'ALIAS' | 'SKILL' }

/**
 * Semantic step for an unknown term (§6 steps 2–8): exact / alias key → already known (null); a very close name →
 * propose it as an ALIAS of that skill; a loosely related one → propose a new SKILL related to it; nothing close →
 * a new SKILL for Admin to classify. Never creates a relation by itself.
 */
export function suggestForTerm(term: string, entries: DictionaryEntry[]): Suggestion | 'KNOWN' | null {
  const key = foldKey(term);
  if (!key) return null;
  let best: Suggestion | null = null;
  for (const e of entries) {
    for (const t of [e.name, ...e.aliases]) {
      if (foldKey(t) === key) return 'KNOWN';
      const s = termSimilarity(term, t);
      if (!best || s > best.similarity) best = { skillId: e.skillId, name: e.name, similarity: Math.round(s * 100) / 100, kind: 'SKILL' };
    }
  }
  // Below 0.65 the closest name is usually a coincidence of letters ("nông nghiệp" ~ "nhiễm khuẩn"): suggest nothing.
  if (!best || best.similarity < 0.65) return null;
  return { ...best, kind: best.similarity >= 0.85 ? 'ALIAS' : 'SKILL' };
}

/** A child must sit strictly below its parent in DOMAIN → SPECIALIZATION → JOB_FAMILY → JOB_ROLE (levels may be skipped). */
export function validParent(kind: NodeKind, parentKind: NodeKind | null): boolean {
  if (parentKind === null) return kind === 'DOMAIN';
  return NODE_KINDS.indexOf(kind) > NODE_KINDS.indexOf(parentKind);
}

export interface FlatNode { id: number; parentId: number | null; kind: NodeKind; name: string; [k: string]: unknown }
export type TreeNode<T extends FlatNode> = T & { children: TreeNode<T>[] };

/** Nested tree from rows; orphans (parent missing or inactive) become roots so nothing disappears from Admin. */
export function buildTree<T extends FlatNode>(rows: T[]): TreeNode<T>[] {
  const byId = new Map<number, TreeNode<T>>(rows.map((r) => [r.id, { ...r, children: [] }]));
  const roots: TreeNode<T>[] = [];
  for (const n of byId.values()) {
    const parent = n.parentId != null ? byId.get(n.parentId) : undefined;
    if (parent) parent.children.push(n);
    else roots.push(n);
  }
  const sort = (list: TreeNode<T>[]) => {
    list.sort((a, b) => NODE_KINDS.indexOf(a.kind) - NODE_KINDS.indexOf(b.kind) || a.name.localeCompare(b.name, 'vi'));
    list.forEach((c) => sort(c.children));
  };
  sort(roots);
  return roots;
}

/** Would setting `parentId` as the parent of `id` create a loop? */
export function createsCycle(id: number, parentId: number | null, parentOf: Map<number, number | null>): boolean {
  let cur = parentId;
  for (let guard = 0; cur != null && guard < 1000; guard++) {
    if (cur === id) return true;
    cur = parentOf.get(cur) ?? null;
  }
  return false;
}

// ----- CSV (RFC 4180 subset: quoted fields, "" escapes, CRLF/LF) --------------------------------------------------

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const cell = (v: unknown) => {
    const s = v == null ? '' : Array.isArray(v) ? v.join('|') : String(v);
    // A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((x) => x !== '')) rows.push(row); }
  const [head, ...body] = rows;
  if (!head) return [];
  const cols = head.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? '').trim()])));
}

/** Split an alias / list cell ("a|b|c"), dropping blanks and duplicates by folded key. */
export function splitList(cell: string | undefined): string[] {
  const seen = new Set<string>();
  return (cell ?? '').split('|').map((x) => x.trim()).filter((x) => {
    const k = foldKey(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
