import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** Item of GET /admin/jobs/pending (JobPosting with company and skills). */
export interface PendingJob {
  id: string;
  title: string;
  jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';
  field: string;
  location: string;
  isRemote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  description: string;
  requirements: string;
  benefits: string | null;
  createdAt: string;
  /** Version of the content the admin reads; sent back with the decision (409 if HR changed it meanwhile). */
  contentHash?: string;
  company: { id: string; name: string; verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' };
  skills: { skillId: number; requirement: 'REQUIRED' | 'PREFERRED'; skill: { canonicalName: string } }[];
}

export interface ModerateJobInput {
  id: string;
  action: 'APPROVE' | 'REJECT';
  /** Required when rejecting (≤ 500). */
  reason?: string;
  contentHash?: string;
}

export const moderationKeys = {
  pendingJobs: ['admin', 'jobs', 'pending'] as const,
};

export function usePendingJobs() {
  return useQuery({ queryKey: moderationKeys.pendingJobs, queryFn: () => apiClient<PendingJob[]>('/admin/jobs/pending') });
}

export function useModerateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ModerateJobInput) =>
      apiClient<void>(`/admin/jobs/${id}/moderation`, { method: 'PATCH', body: JSON.stringify(body) }),
    // Also after a 409 (someone else decided / HR edited): the queue must show the current state.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: moderationKeys.pendingJobs });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
    },
  });
}
