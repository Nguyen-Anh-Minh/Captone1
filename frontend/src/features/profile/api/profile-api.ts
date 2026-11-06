import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { ProfileInput, StudentProfile } from '../types';

export const profileKeys = {
  mine: ['profile', 'me'] as const,
};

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
