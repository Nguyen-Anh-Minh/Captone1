import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { MyApplication, MyInterview } from '../types';

export const applicationKeys = {
  mine: ['applications', 'me'] as const,
  interviews: ['applications', 'interviews'] as const,
};

export function useMyInterviews() {
  return useQuery({
    queryKey: applicationKeys.interviews,
    queryFn: () => apiClient<MyInterview[]>('/students/me/interviews'),
  });
}

export function useMyApplications() {
  return useQuery({
    queryKey: applicationKeys.mine,
    queryFn: () => apiClient<MyApplication[]>('/applications/me'),
  });
}

export function useWithdrawApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient<void>(`/applications/${id}/withdraw`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationKeys.mine }),
  });
}
