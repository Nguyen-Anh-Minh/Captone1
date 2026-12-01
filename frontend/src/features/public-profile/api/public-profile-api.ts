import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** Which optional sections the link shares (education / experience / certifications: the copy the student confirmed). */
export interface PublicScope { cvSkills: boolean; education: boolean; experience: boolean; certifications: boolean }

export interface PublicProfileSetting {
  enabled: boolean;
  slug: string | null;
  since?: string | null;
  /** The link stops working after this time; null = until turned off. */
  expiresAt?: string | null;
  expired?: boolean;
  scope?: PublicScope;
}

export interface PublicProfileInput { enabled: boolean; expiresInDays?: 0 | 7 | 30 | 90; scope?: PublicScope; regenerate?: boolean }

/** GET /public/profiles/:slug — what anyone with the link sees. */
export interface PublicProfile {
  fullName: string;
  headline: string | null;
  field: string | null;
  location: string | null;
  summary: string | null;
  verifiedSkills: { name: string; level: number; verifiedAt: string }[];
  cvSkills: string[];
  education?: { school: string; degree: string | null; period: string | null; gpa: string | null }[];
  experience?: { role: string; organization: string | null; period: string | null; highlights: string[] }[];
  certifications?: { name: string; issuer: string | null; year: string | null }[];
  /** When the student confirmed the CV sections shown. */
  confirmedAt?: string | null;
  publicSince: string | null;
  expiresAt?: string | null;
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
    mutationFn: (input: PublicProfileInput) =>
      apiClient<PublicProfileSetting>('/students/me/public-profile', { method: 'PUT', body: JSON.stringify(input) }),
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
