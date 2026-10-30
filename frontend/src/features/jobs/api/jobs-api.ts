import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Page } from '@/types/api';
import type { JobQuery, JobSummary } from '../types';

export const jobKeys = {
  all: ['jobs'] as const,
  list: (query: JobQuery) => ['jobs', 'list', query] as const,
};

export function useJobs(query: JobQuery) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.page && query.page > 1) params.set('page', String(query.page));
  return useQuery({
    queryKey: jobKeys.list(query),
    queryFn: () => apiClient<Page<JobSummary>>(`/jobs?${params}`),
    placeholderData: keepPreviousData,
  });
}
