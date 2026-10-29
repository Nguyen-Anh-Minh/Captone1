import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { CatalogSkill, ProfileInput, SkillInput, StudentProfile } from '../types';

export const profileKeys = {
  mine: ['profile', 'me'] as const,
  catalog: ['skills', 'catalog'] as const,
};

export function useMyProfile() {
  return useQuery({ queryKey: profileKeys.mine, queryFn: () => apiClient<StudentProfile>('/students/me/profile') });
}

export function useSkillCatalog() {
  return useQuery({
    queryKey: profileKeys.catalog,
    queryFn: () => apiClient<CatalogSkill[]>('/skills'),
    staleTime: 30 * 60_000, // the catalog changes rarely
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) =>
      apiClient<StudentProfile>('/students/me/profile', { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (profile) => queryClient.setQueryData(profileKeys.mine, profile),
  });
}

export function useUpsertSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ skillId, ...body }: SkillInput) =>
      apiClient<void>(`/students/me/skills/${skillId}`, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.mine }),
  });
}

export function useRemoveSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skillId: number) => apiClient<void>(`/students/me/skills/${skillId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.mine }),
  });
}
