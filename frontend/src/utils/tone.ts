/**
 * Identity tones (DESIGN_SYSTEM §2.1, sc.tone-*): tint initials/avatars so lists are easier to scan. Decorative only,
 * never a status. A name always gets the same tone.
 */
export const TONES = [
  'bg-sc-tone-blue-bg text-sc-tone-blue-text',
  'bg-sc-tone-indigo-bg text-sc-tone-indigo-text',
  'bg-sc-tone-teal-bg text-sc-tone-teal-text',
  'bg-sc-tone-violet-bg text-sc-tone-violet-text',
  'bg-sc-tone-amber-bg text-sc-tone-amber-text',
  'bg-sc-tone-rose-bg text-sc-tone-rose-text',
  'bg-sc-tone-green-bg text-sc-tone-green-text',
  'bg-sc-tone-orange-bg text-sc-tone-orange-text',
] as const;

/** 32-bit finalizer (MurmurHash3 fmix32): similar names such as "Sao Việt" / "Sao Mai" land on different tones. */
function mix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function toneOf(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TONES[mix(h) % TONES.length];
}

/** Score tiers for match percentages: ≥ 70 strong, ≥ 40 partial, else weak. */
export function scoreTone(score: number): { pill: string; bar: string } {
  if (score >= 70) return { pill: 'bg-sc-success-bg text-sc-success-text', bar: 'bg-sc-success-text' };
  if (score >= 40) return { pill: 'bg-sc-match-bg text-sc-match-text', bar: 'bg-[#C9A227]' };
  return { pill: 'bg-sc-info-bg text-sc-muted', bar: 'bg-sc-muted' };
}
