import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Page } from '@/types/api';
import type { LearningPlan, LearningStatus, Roadmap, SkillJob, TargetJob } from '../types';

export const roadmapKeys = {
  all: ['roadmap'] as const,
  mine: (jobId: string | null) => ['roadmap', 'me', jobId ?? 'ALL'] as const,
  plan: (skillId: number, targetLevel: number) => ['roadmap', 'plan', skillId, targetLevel] as const,
  targets: ['roadmap', 'target-jobs'] as const,
  skillJobs: (skillId: number) => ['roadmap', 'skill-jobs', skillId] as const,
};

/** Open jobs asking for one skill; loaded when the student opens the list. */
export function useSkillJobs(skillId: number, enabled: boolean) {
  return useQuery({
    queryKey: roadmapKeys.skillJobs(skillId),
    queryFn: () => apiClient<SkillJob[]>(`/students/me/roadmap/skills/${skillId}/jobs`),
    enabled,
    staleTime: 60_000,
  });
}

const query = (jobId: string | null) => (jobId ? `?jobId=${encodeURIComponent(jobId)}` : '');

/** GET /students/me/roadmap — computed by Core on every call from the current CV. jobId null = all open jobs. */
export function useMyRoadmap(jobId: string | null) {
  return useQuery({
    queryKey: roadmapKeys.mine(jobId),
    queryFn: () => apiClient<Roadmap>(`/students/me/roadmap${query(jobId)}`),
    placeholderData: keepPreviousData,
  });
}

/** PUT /students/me/roadmap/skills/:id/progress — every roadmap view (any target job) shows the change. */
export function useSetProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ skillId, status }: { skillId: number; status: LearningStatus }) =>
      apiClient<{ skillId: number; status: LearningStatus }>(`/students/me/roadmap/skills/${skillId}/progress`, {
        method: 'PUT', body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roadmap', 'me'] }),
  });
}

/** While the server generates the plan in the background (HTTP 202). */
export interface PlanPreparing { status: 'PREPARING'; jobId: string }

export const isPreparing = (v: unknown): v is PlanPreparing =>
  typeof v === 'object' && v !== null && (v as { status?: unknown }).status === 'PREPARING';

/** Polling while preparing: every 5 s, for at most 6 minutes (the server retries Gemini for ~13 min at worst). */
const PREPARING_POLL_MS = 5000;
const PREPARING_MAX_POLLS = 72;

/**
 * AI learning plan, generated once per skill and level by the server in the background; loaded only when the
 * student opens it. Until it exists the server answers PREPARING and the query polls.
 */
export function useLearningPlan(skillId: number, targetLevel: number, enabled: boolean) {
  return useQuery({
    queryKey: roadmapKeys.plan(skillId, targetLevel),
    queryFn: () => apiClient<LearningPlan | PlanPreparing>(`/students/me/roadmap/skills/${skillId}/plan?targetLevel=${targetLevel}`),
    enabled,
    retry: false,
    staleTime: Infinity,
    refetchInterval: (query) =>
      isPreparing(query.state.data) && query.state.dataUpdateCount < PREPARING_MAX_POLLS ? PREPARING_POLL_MS : false,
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
