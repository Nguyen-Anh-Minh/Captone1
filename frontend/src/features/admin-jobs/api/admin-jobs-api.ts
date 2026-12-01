import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiDownload } from '@/lib/api-client';

export type JobQualityFlag = 'NO_SKILLS' | 'NO_SALARY' | 'SHORT_DESCRIPTION' | 'SHORT_REQUIREMENTS' | 'NO_DEADLINE' | 'EXPIRED_OPEN' | 'DUPLICATE';

/** Row of GET /admin/jobs (AdminJobsService.list). */
export interface AdminJob {
  id: string;
  title: string;
  status: string;
  field: string;
  sector: string;
  location: string;
  jobType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  createdAt: string | null;
  /** Version the Admin acts on (409 if HR changed the job since). */
  updatedAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  company: { id: string; name: string; suspended: boolean };
  applications: number;
  skills: number;
  duplicates: number;
  quality: JobQualityFlag[];
}

export interface AdminJobDetail extends Omit<AdminJob, 'skills'> {
  description: string;
  requirements: string;
  benefits: string | null;
  experienceMonths: number | null;
  skills: { name: string; requirement: string }[];
  qualifications: { kind: string; name: string; requirement: string }[];
  duplicateJobs: { id: string; title: string; status: string; createdAt: string | null }[];
  history: { id: string; actorName: string | null; action: string; outcome: string; summary: Record<string, unknown> | null; createdAt: string }[];
  moderation: { action: string; reason: string | null; createdAt: string; adminName: string | null }[];
}

export interface JobQuery {
  q?: string;
  status?: string;
  companyId?: string;
  sector?: string;
  duplicates?: boolean;
  sort?: 'createdAt' | 'publishedAt' | 'title' | 'applications';
  page: number;
  size: 10 | 20 | 50;
}

function params(q: Partial<JobQuery>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && v !== false) p.set(k, String(v));
  return p;
}

export function useAdminJobs(q: JobQuery) {
  return useQuery({
    queryKey: ['admin', 'jobs', 'list', q] as const,
    queryFn: () => apiClient<{ items: AdminJob[]; total: number; counts: Record<string, number> }>(`/admin/jobs?${params(q)}`),
    placeholderData: keepPreviousData,
  });
}

export function useAdminJob(id: string | null) {
  return useQuery({
    queryKey: ['admin', 'jobs', 'detail', id ?? ''] as const,
    queryFn: () => apiClient<AdminJobDetail>(`/admin/jobs/${id}`),
    enabled: !!id,
  });
}

export type JobAction = 'approve' | 'reject' | 'close' | 'reopen';

export function useJobAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, updatedAt, reason }: { id: string; action: JobAction; updatedAt: string; reason?: string }) =>
      apiClient<unknown>(`/admin/jobs/${id}/${action}`, { method: 'POST', body: JSON.stringify({ updatedAt, reason }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export async function downloadJobsCsv(q: JobQuery): Promise<void> {
  const blob = await apiDownload(`/admin/jobs/export?${params({ ...q, page: undefined, size: undefined })}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tin-tuyen-dung-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
