import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { CvHighlights, ProfileInput, StudentProfile } from '../types';

export const profileKeys = {
  mine: ['profile', 'me'] as const,
  /** Keyed by CV version: a new CV is a new version, so its highlights are fetched fresh. */
  highlights: (cvVersionId: string | null) => ['profile', 'cv-highlights', cvVersionId ?? 'NONE'] as const,
};

/** Projects, achievements, GPA, certificates, experience of the current CV (first load may take AI time). */
export function useCvHighlights(cvVersionId: string | null) {
  return useQuery({
    queryKey: profileKeys.highlights(cvVersionId),
    queryFn: () => apiClient<{ cvVersionId: string | null; highlights: CvHighlights | null }>('/students/me/cv-highlights'),
    enabled: cvVersionId !== null,
    staleTime: Infinity,
    retry: false,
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
