import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Company, CompanyInput } from '../types';

export const companyKeys = {
  mine: ['companies', 'me'] as const,
};

export function useMyCompany() {
  return useQuery({ queryKey: companyKeys.mine, queryFn: () => apiClient<Company>('/companies/me') });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompanyInput) => apiClient<Company>('/companies/me', { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (company) => queryClient.setQueryData(companyKeys.mine, company),
  });
}
