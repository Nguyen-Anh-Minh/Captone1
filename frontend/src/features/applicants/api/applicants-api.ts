import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type {
  Applicant, ApplicantDetail, ApplicantQuery, ApplicantRanking, ChangeStatusInput, CompanyInterview, HrApplication,
  HrApplicationQuery, Interview, Paged, ScheduleInterviewInput,
} from '../types';

export const applicantKeys = {
  all: ['applicants'] as const,
  byJob: (jobId: string, query: ApplicantQuery) => ['applicants', jobId, query] as const,
  detail: (id: string) => ['applicants', 'detail', id] as const,
  interviews: (applicationId: string) => ['applicants', 'interviews', applicationId] as const,
  company: (query: HrApplicationQuery) => ['applicants', 'company', query] as const,
  ranking: (jobId: string) => ['applicants', 'ranking', jobId] as const,
  calendar: ['applicants', 'calendar'] as const,
};

/** Every applicant of the company (ATS board / table): GET /companies/me/applications. */
export function useHrApplications(query: HrApplicationQuery) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') params.set(k, String(v));
  return useQuery({
    queryKey: applicantKeys.company(query),
    queryFn: () => apiClient<Paged<HrApplication>>(`/companies/me/applications?${params}`),
    placeholderData: keepPreviousData,
  });
}

/** "AI xếp hạng ứng viên": GET /companies/me/jobs/:id/ranking (OKF explanation per applicant). */
export function useApplicantRanking(jobId: string | null) {
  return useQuery({
    queryKey: applicantKeys.ranking(jobId ?? ''),
    queryFn: () => apiClient<ApplicantRanking>(`/companies/me/jobs/${jobId}/ranking`),
    enabled: Boolean(jobId),
    staleTime: 60_000,
  });
}

/** Company interview calendar: GET /companies/me/interviews (all applications). */
export function useCompanyInterviews() {
  return useQuery({
    queryKey: applicantKeys.calendar,
    queryFn: () => apiClient<CompanyInterview[]>('/companies/me/interviews'),
  });
}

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

/** "Chi tiết ứng viên": GET /companies/me/applications/:id (profile, skills, CV link 5 phút, allowedTransitions). */
export function useApplicant(applicationId: string) {
  return useQuery({
    queryKey: applicantKeys.detail(applicationId),
    queryFn: () => apiClient<ApplicantDetail>(`/companies/me/applications/${applicationId}`),
    enabled: Boolean(applicationId),
  });
}

/** Lịch phỏng vấn của 1 đơn: GET /companies/me/interviews?applicationId. */
export function useApplicationInterviews(applicationId: string) {
  return useQuery({
    queryKey: applicantKeys.interviews(applicationId),
    queryFn: () => apiClient<Interview[]>(`/companies/me/interviews?applicationId=${applicationId}`),
    enabled: Boolean(applicationId),
  });
}

/** POST /companies/me/applications/:id/interviews — đơn UNDER_REVIEW được Core chuyển sang INTERVIEW. */
export function useScheduleInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, ...body }: ScheduleInterviewInput) =>
      apiClient<Interview>(`/companies/me/applications/${applicationId}/interviews`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicantKeys.all }),
  });
}

export function useCancelInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      apiClient<void>(`/companies/me/interviews/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicantKeys.all }),
  });
}

export function useChangeApplicantStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ChangeStatusInput) =>
      apiClient<Applicant>(`/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicantKeys.all }),
  });
}
