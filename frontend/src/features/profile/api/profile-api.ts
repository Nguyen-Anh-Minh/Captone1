import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { CvHighlights, ProfileInput, StudentProfile } from '../types';

export const profileKeys = {
  mine: ['profile', 'me'] as const,
  /** Keyed by CV version: a new CV is a new version, so its highlights are fetched fresh. */
  highlights: (cvVersionId: string | null) => ['profile', 'cv-highlights', cvVersionId ?? 'NONE'] as const,
};

/** Projects, achievements, GPA, certificates, experience of the current CV (first load may take AI time). */
/** READY: AI version; PENDING: AI version still being built in the background; FAILED / SKIPPED: rule-based only. */
export type HighlightsStatus = 'READY' | 'PENDING' | 'FAILED' | 'SKIPPED';

/**
 * CV highlights of the current CV. The server builds the AI version in the background after the CV is parsed
 * and returns the rule-based version meanwhile (`status: PENDING`); poll every 5 s for up to 3 minutes.
 */
export function useCvHighlights(cvVersionId: string | null) {
  return useQuery({
    queryKey: profileKeys.highlights(cvVersionId),
    // otherSkills (ADR-0008): skills the CV lists that the dictionary does not know, as written; not used for matching.
    queryFn: () => apiClient<{ cvVersionId: string | null; status: HighlightsStatus | null; highlights: CvHighlights | null;
      otherSkills?: string[]; confirmedAt?: string | null }>('/students/me/cv-highlights'),
    enabled: cvVersionId !== null,
    staleTime: Infinity,
    retry: false,
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' && query.state.dataUpdateCount < 36 ? 5000 : false),
  });
}

export function useMyProfile() {
  return useQuery({ queryKey: profileKeys.mine, queryFn: () => apiClient<StudentProfile>('/students/me/profile') });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) =>
      apiClient<StudentProfile>('/students/me/profile', { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (profile) => queryClient.setQueryData(profileKeys.mine, profile),
  });
}

export function useRemoveSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skillId: number) => apiClient<void>(`/students/me/skills/${skillId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.mine }),
  });
}
