import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Page } from '@/types/api';
import type { Roadmap, RoadmapItemStatus, TargetJob } from '../types';

export const roadmapKeys = {
  all: ['roadmap'] as const,
  mine: (jobId: string | null) => ['roadmap', 'me', jobId ?? 'ALL'] as const,
  targets: ['roadmap', 'target-jobs'] as const,
};

const query = (jobId: string | null) => (jobId ? `?jobId=${encodeURIComponent(jobId)}` : '');

/** GET /students/me/roadmap — Core builds it on the first call. jobId null = all open jobs. */
export function useMyRoadmap(jobId: string | null) {
  return useQuery({
    queryKey: roadmapKeys.mine(jobId),
    queryFn: () => apiClient<Roadmap>(`/students/me/roadmap${query(jobId)}`),
    placeholderData: keepPreviousData,
  });
}

/** Recompute after the student adds skills; progress of skills still missing is kept. */
export function useRefreshRoadmap(jobId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient<Roadmap>(`/students/me/roadmap/refresh${query(jobId)}`, { method: 'POST' }),
    onSuccess: (roadmap) => queryClient.setQueryData(roadmapKeys.mine(jobId), roadmap),
  });
}

export function useUpdateRoadmapItem(jobId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: RoadmapItemStatus }) =>
      apiClient<Roadmap>(`/students/me/roadmap/items/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
    onSuccess: (roadmap) => queryClient.setQueryData(roadmapKeys.mine(jobId), roadmap),
  });
}

/** Newest open jobs for the "Vị trí mục tiêu" picker (Core caps size at 50). */
export function useTargetJobs() {
  return useQuery({
    queryKey: roadmapKeys.targets,
    queryFn: async () => (await apiClient<Page<TargetJob>>('/jobs?size=50')).items,
    staleTime: 5 * 60_000,
  });
}
