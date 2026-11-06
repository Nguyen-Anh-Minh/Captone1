import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Applicant, ApplicantQuery, ChangeStatusInput } from '../types';

export const applicantKeys = {
  all: ['applicants'] as const,
  byJob: (jobId: string, query: ApplicantQuery) => ['applicants', jobId, query] as const,
};

export function useApplicants(jobId: string, query: ApplicantQuery) {
  const params = new URLSearchParams({ sort: query.sort });
  if (query.status) params.set('status', query.status);
  if (query.minScore != null) params.set('minScore', String(query.minScore));
  return useQuery({
    queryKey: applicantKeys.byJob(jobId, query),
    queryFn: () => apiClient<Applicant[]>(`/companies/me/jobs/${jobId}/applications?${params}`),
    placeholderData: keepPreviousData,
    enabled: !!jobId,
  });
}

/** One applicant, read from the job's list (Core has no GET for a single application for HR). */
export function useApplicant(jobId: string, applicationId: string) {
  const query = useApplicants(jobId, { sort: 'matchScore' });
  return { ...query, applicant: query.data?.find((a) => a.id === applicationId) };
}

export function useChangeApplicantStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ChangeStatusInput) =>
      apiClient<Applicant>(`/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicantKeys.all }),
  });
}
