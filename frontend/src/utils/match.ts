import type { Tone } from '@/components/ui/badge';

/**
 * Colour tier of a 0–100 match score (tokens.match: high / mid / low).
 * Thresholds are a UI choice only; the score itself comes from the AI Service and is advisory.
 */
export function matchTone(score: number): Extract<Tone, 'match-high' | 'match-mid' | 'match-low'> {
  if (score >= 70) return 'match-high';
  if (score >= 50) return 'match-mid';
  return 'match-low';
}
