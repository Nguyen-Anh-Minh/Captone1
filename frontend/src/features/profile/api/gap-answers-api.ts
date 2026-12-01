import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export type GapKind = 'SKILL' | 'QUALIFICATION';
export type GapAnswerValue = 'HAVE' | 'LEARNING' | 'NO';

/** GET /students/me/gap-answers: the student's own answers; never part of a score. */
export interface GapAnswer { kind: GapKind; item: string; answer: GapAnswerValue; note: string | null; updatedAt: string }

export const GAP_ANSWER_LABEL: Record<GapAnswerValue, string> = { HAVE: 'Tôi có', LEARNING: 'Đang học', NO: 'Chưa có' };

/** Same rule as Core gapKey(): case, spacing and Vietnamese diacritics do not matter. */
export const gapKey = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

const KEY = ['profile', 'gap-answers'] as const;

export function useGapAnswers(enabled = true) {
  return useQuery({ queryKey: KEY, queryFn: () => apiClient<GapAnswer[]>('/students/me/gap-answers'), enabled });
}

export function useSaveGapAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { kind: GapKind; item: string; answer: GapAnswerValue; note?: string | null }) =>
      apiClient<GapAnswer[]>('/students/me/gap-answers', { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: (list) => qc.setQueryData(KEY, list),
  });
}

export function useDeleteGapAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, item }: { kind: GapKind; item: string }) =>
      apiClient<GapAnswer[]>(`/students/me/gap-answers?kind=${kind}&item=${encodeURIComponent(item)}`, { method: 'DELETE' }),
    onSuccess: (list) => qc.setQueryData(KEY, list),
  });
}
