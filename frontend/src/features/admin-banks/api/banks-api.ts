import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export interface PendingBank { id: number; skill: string; code: string; version: number; generatedBy: string | null; }

export interface BankDetail {
  id: number;
  skill: string;
  status: 'DRAFT' | 'ACTIVE' | 'RETIRED';
  reviewedAt: string | null;
  questions: {
    id: number; level: number | null; competency: string; type: string; prompt: string;
    codeSnippet: string | null; options: { key: string; text: string }[]; answerKey: string;
  }[];
}

export const bankKeys = {
  pending: ['admin', 'banks'] as const,
  detail: (id: number) => ['admin', 'banks', id] as const,
};

export function usePendingBanks() {
  return useQuery({ queryKey: bankKeys.pending, queryFn: () => apiClient<PendingBank[]>('/admin/assessment-banks') });
}

export function useBank(id: number | null) {
  return useQuery({
    queryKey: bankKeys.detail(id ?? 0), enabled: id !== null,
    queryFn: () => apiClient<BankDetail>(`/admin/assessment-banks/${id}`),
  });
}

export function useReviewBank() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'approve' | 'retire' }) =>
      apiClient(`/admin/assessment-banks/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: bankKeys.pending }),
  });
}
