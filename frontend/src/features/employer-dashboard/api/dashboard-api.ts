import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { DashboardPeriod, EmployerDashboard } from '../types';

export function useEmployerDashboard(days: DashboardPeriod) {
  return useQuery({
    queryKey: ['companies', 'me', 'dashboard', days],
    queryFn: () => apiClient<EmployerDashboard>(`/companies/me/dashboard?days=${days}`),
    placeholderData: keepPreviousData,
  });
}
