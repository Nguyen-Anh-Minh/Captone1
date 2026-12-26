import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { ProfileDraft, ReviewSections } from '../utils/review';

/**
 * Endpoints of the "Tải CV / Tạo hồ sơ" flow (LinkedIn-style: upload → scan → review → profile). Own cache keys
 * (shapes of other features are not reused); after saving, the profile and CV caches of the other pages are refreshed.
 */
export interface OnbCvVersion { id: string; versionNo: number; parseStatus: 'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED'; parseError?: string | null }
export interface OnbCv { id: string; name: string; versions?: OnbCvVersion[] }
export interface OnbProfile {
  headline: string | null; field: string | null; location: string | null; summary: string | null;
  desiredSalaryMin?: number | null; desiredSalaryMax?: number | null;
  careerLevel?: ProfileDraft['careerLevel']; employmentType?: ProfileDraft['employmentType'];
  skills: { id: number; name: string }[];
}
export interface OnbHighlights {
  status: 'READY' | 'PENDING' | 'FAILED' | 'SKIPPED' | null;
  highlights: null | { summary: string | null; projects: { name: string; technologies: string[] }[]; languages: string[] };
}
export interface OnbReview {
  cvVersionId: string | null; status: 'READY' | 'PENDING' | 'FAILED' | 'SKIPPED' | null;
  ai: ReviewSections | null; saved: ReviewSections | null; rowVersion: number;
}
export interface OnbMe { fullName: string | null; email: string; phone?: string | null }

const keys = {
  cvs: ['cv-onboarding', 'cvs'] as const,
  profile: ['cv-onboarding', 'profile'] as const,
  review: ['cv-onboarding', 'review'] as const,
  highlights: ['cv-onboarding', 'highlights'] as const,
  me: ['cv-onboarding', 'me'] as const,
  catalog: ['cv-onboarding', 'skills'] as const,
};

export const useOnbCvs = (poll: boolean) => useQuery({
  queryKey: keys.cvs, queryFn: () => apiClient<OnbCv[]>('/cvs'), refetchInterval: poll ? 2500 : false,
});
export const useOnbProfile = () => useQuery({ queryKey: keys.profile, queryFn: () => apiClient<OnbProfile>('/students/me/profile') });
export const useOnbMe = () => useQuery({ queryKey: keys.me, queryFn: () => apiClient<OnbMe>('/auth/me'), staleTime: 5 * 60_000 });
export const useOnbReview = (enabled: boolean, poll: boolean) => useQuery({
  queryKey: keys.review, queryFn: () => apiClient<OnbReview>('/students/me/cv-review'), enabled, retry: false, refetchInterval: poll ? 3000 : false,
});
export const useOnbHighlights = (enabled: boolean) => useQuery({
  queryKey: keys.highlights, queryFn: () => apiClient<OnbHighlights>('/students/me/cv-highlights'), enabled, retry: false,
});
export interface OnbExtracted { status: string; skills: { id: number; name: string; proficiency: number | null }[] }
export const useOnbExtracted = (cvId: string | null, versionId: string | null) => useQuery({
  queryKey: ['cv-onboarding', 'extracted', versionId], enabled: Boolean(cvId && versionId), retry: false,
  queryFn: () => apiClient<OnbExtracted>(`/cvs/${cvId}/versions/${versionId}/extracted-skills`),
});
export const useOnbCatalog = (enabled: boolean) => useQuery({
  queryKey: keys.catalog, queryFn: () => apiClient<{ id: number; canonicalName: string }[]>('/skills'), enabled, staleTime: 10 * 60_000,
});

/** Creates the CV when the account has none (name from the file), then uploads the file as a new version (202). */
export function useOnbUpload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, cvId }: { file: File; cvId: string | null }) => {
      const id = cvId ?? (await existingOrNewCv(file.name));
      const form = new FormData();
      form.append('file', file);
      const v = await apiClient<{ versionId: string }>(`/cvs/${id}/versions`, { method: 'POST', body: form });
      return { cvId: id, versionId: v.versionId };
    },
    // The CV container may have been created even when the upload itself failed (e.g. consent asked first):
    // refresh the CV lists so the page and the next attempt see it.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['cvs'] });
      void qc.invalidateQueries({ queryKey: ['cv-onboarding'] });
    },
  });
}

/**
 * One active CV per account (Core rule). Reuse it when it exists — e.g. created by an earlier attempt whose upload
 * stopped at the consent question — and create it only when there is none; a create that loses a race reads again.
 */
async function existingOrNewCv(fileName: string): Promise<string> {
  const current = await apiClient<OnbCv[]>('/cvs');
  if (current[0]) return current[0].id;
  try {
    return (await apiClient<OnbCv>('/cvs', { method: 'POST', body: JSON.stringify({ name: cvNameOf(fileName) }) })).id;
  } catch (e) {
    const again = await apiClient<OnbCv[]>('/cvs');
    if (again[0]) return again[0].id;
    throw e;
  }
}

export const useOnbConsent = () => useMutation({ mutationFn: () => apiClient<void>('/cvs/consent', { method: 'POST' }) });

/** "Lưu bản tạm" / "Hoàn thành hồ sơ": profile + preferences, the reviewed CV sections, self-declared skills. */
export function useOnbSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      profile: Record<string, unknown>; review: { cvVersionId: string; rowVersion: number; data: ReviewSections } | null;
      addSkills: number[]; confirm: boolean;
      /** Skills read from the CV that the student kept: recorded with the CV version as their source. */
      applyCv: { cvId: string; versionId: string; skillIds: number[] } | null;
    }) => {
      await apiClient('/students/me/profile', { method: 'PUT', body: JSON.stringify(body.profile) });
      if (body.review) {
        await apiClient('/students/me/cv-review', { method: 'PUT', body: JSON.stringify({ ...body.review, confirm: body.confirm }) });
      }
      if (body.applyCv && body.applyCv.skillIds.length) {
        const { cvId, versionId, skillIds } = body.applyCv;
        await apiClient(`/cvs/${cvId}/versions/${versionId}/apply-skills`, {
          method: 'POST', body: JSON.stringify({ skills: skillIds.map((skillId) => ({ skillId, proficiency: 3 })) }),
        });
      }
      for (const skillId of body.addSkills) {
        await apiClient(`/students/me/skills/${skillId}`, { method: 'PUT', body: JSON.stringify({ proficiency: 3 }) });
      }
    },
    onSuccess: () => {
      for (const k of [['cv-onboarding'], ['profile'], ['cvs'], ['career'], ['jobs', 'recommended']]) void qc.invalidateQueries({ queryKey: k });
    },
  });
}

/** "CV Nguyễn Văn A.pdf" → "CV Nguyễn Văn A"; never empty, at most 120 characters (Core rule). */
export function cvNameOf(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  return (base || 'CV của tôi').slice(0, 120);
}
