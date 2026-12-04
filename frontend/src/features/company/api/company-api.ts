import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Company, CompanyInput, CompanyMembers } from '../types';

export const companyKeys = {
  mine: ['companies', 'me'] as const,
  members: ['companies', 'me', 'members'] as const,
};

export function useMyCompany() {
  return useQuery({ queryKey: companyKeys.mine, queryFn: () => apiClient<Company>('/companies/me') });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompanyInput) => apiClient<Company>('/companies/me', { method: 'PUT', body: JSON.stringify(input) }),
    // The PUT answer has no myRole: read the company again.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: companyKeys.mine, exact: true }),
  });
}

export function useCompanyMembers() {
  return useQuery({ queryKey: companyKeys.members, queryFn: () => apiClient<CompanyMembers>('/companies/me/members') });
}

export function useInviteMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; fullName: string }) =>
      apiClient<{ userId: string; inviteSent: boolean }>('/companies/me/members', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: companyKeys.members }),
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiClient<{ removed: string }>(`/companies/me/members/${userId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: companyKeys.members }),
  });
}
