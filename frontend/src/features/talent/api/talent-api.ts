import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { StudentInvitation, TalentCandidate } from '../types';

export const talentKeys = {
  search: (jobId: string) => ['talent', 'search', jobId] as const,
  invitations: ['talent', 'invitations'] as const,
};

export function useTalent(jobId: string | null) {
  return useQuery({
    queryKey: talentKeys.search(jobId ?? ''),
    queryFn: () => apiClient<{ jobId: string; items: TalentCandidate[] }>(`/companies/me/jobs/${jobId}/talent`),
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
