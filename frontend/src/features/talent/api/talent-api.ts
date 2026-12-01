import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { KeywordSearchResponse, StudentInvitation, TalentSearchResponse } from '../types';

export const talentKeys = {
  search: (jobId: string) => ['talent', 'search', jobId] as const,
  invitations: ['talent', 'invitations'] as const,
  keyword: (q: string) => ['talent', 'keyword', q] as const,
};

/** Keyword search across industries; runs only for a term of 2+ characters. */
export function useTalentKeywordSearch(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: talentKeys.keyword(term),
    queryFn: () => apiClient<KeywordSearchResponse>(`/companies/me/talent/search?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    staleTime: 60_000,
  });
}

export function useTalent(jobId: string | null) {
  return useQuery({
    queryKey: talentKeys.search(jobId ?? ''),
    queryFn: () => apiClient<TalentSearchResponse>(`/companies/me/jobs/${jobId}/talent`),
    enabled: !!jobId,
  });
}

export function useInvite(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ref, message }: { ref: string; message?: string }) =>
      apiClient(`/companies/me/jobs/${jobId}/talent/${ref}/invite`, { method: 'POST', body: JSON.stringify({ message }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: talentKeys.search(jobId) }),
  });
}

export function useMyInvitations() {
  return useQuery({ queryKey: talentKeys.invitations, queryFn: () => apiClient<StudentInvitation[]>('/students/me/invitations') });
}

export function useRespondInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'ACCEPTED' | 'DECLINED' }) =>
      apiClient(`/students/me/invitations/${id}/respond`, { method: 'POST', body: JSON.stringify({ decision }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: talentKeys.invitations }),
  });
}

export function useSetDiscoverable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (discoverable: boolean) =>
      apiClient<{ discoverable: boolean }>('/students/me/discoverable', { method: 'PUT', body: JSON.stringify({ discoverable }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}
