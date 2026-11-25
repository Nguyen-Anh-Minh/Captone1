import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export interface PublicProfileSetting { enabled: boolean; slug: string | null }

/** GET /public/profiles/:slug — what anyone with the link sees. */
export interface PublicProfile {
  fullName: string;
  headline: string | null;
  field: string | null;
  location: string | null;
  summary: string | null;
  verifiedSkills: { name: string; level: number; verifiedAt: string }[];
  cvSkills: string[];
  publicSince: string | null;
}

export const publicProfileKeys = {
  setting: ['public-profile', 'me'] as const,
  view: (slug: string) => ['public-profile', 'view', slug] as const,
};

export function usePublicProfileSetting() {
  return useQuery({ queryKey: publicProfileKeys.setting, queryFn: () => apiClient<PublicProfileSetting>('/students/me/public-profile') });
}

export function useSetPublicProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      apiClient<PublicProfileSetting>('/students/me/public-profile', { method: 'PUT', body: JSON.stringify({ enabled }) }),
    onSuccess: (data) => qc.setQueryData(publicProfileKeys.setting, data),
  });
}

export function usePublicProfile(slug: string) {
  return useQuery({
    queryKey: publicProfileKeys.view(slug),
    queryFn: () => apiClient<PublicProfile>(`/public/profiles/${encodeURIComponent(slug)}`),
    retry: false,
  });
}
