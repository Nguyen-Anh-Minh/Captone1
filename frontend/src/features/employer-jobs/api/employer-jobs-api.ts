import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { CatalogSkill, EmployerJob, JobInput } from '../types';

export const employerJobKeys = {
  mine: ['companies', 'me', 'jobs'] as const,
  /** Same key as features/profile so the catalog is fetched once per session. */
  skillCatalog: ['skills', 'catalog'] as const,
};

export function useMyJobs() {
  return useQuery({
    queryKey: employerJobKeys.mine,
    queryFn: () => apiClient<EmployerJob[]>('/companies/me/jobs'),
  });
}

/** One job of the company, read from the list (Core has no GET /companies/me/jobs/:id). */
export function useMyJob(id: string) {
  const query = useMyJobs();
  return { ...query, job: query.data?.find((j) => j.id === id) };
}

export function useSkillCatalog() {
  return useQuery({
    queryKey: employerJobKeys.skillCatalog,
    queryFn: () => apiClient<CatalogSkill[]>('/skills'),
    staleTime: 30 * 60_000,
  });
}

export function useSaveJob(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: JobInput) =>
      apiClient<EmployerJob>(id ? `/companies/me/jobs/${id}` : '/companies/me/jobs', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employerJobKeys.mine }),
  });
}

export function useCloseJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient<void>(`/companies/me/jobs/${id}/close`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employerJobKeys.mine }),
  });
}

/** AI suggestion from POST /companies/me/jobs/analyze (reads only the job text). */
export interface JdAnalysis {
  skills: { skillId: number; name: string; requirement: 'REQUIRED' | 'PREFERRED'; minLevel: number | null; reason: string }[];
  unmatched: string[];
  warnings: string[];
}

export function useAnalyzeJob() {
  return useMutation({
    mutationFn: (body: { title: string; description: string; requirements: string }) =>
      apiClient<JdAnalysis>('/companies/me/jobs/analyze', { method: 'POST', body: JSON.stringify(body) }),
  });
}
