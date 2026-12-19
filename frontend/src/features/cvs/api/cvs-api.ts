import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Cv, CvAccessEntry, CvSkillExtraction, CvVersion } from '../types';

export const cvKeys = {
  all: ['cvs'] as const,
  list: () => ['cvs', 'list'] as const,
  detail: (id: string) => ['cvs', id] as const,
  version: (cvId: string, versionId: string) => ['cvs', cvId, 'versions', versionId] as const,
  report: (versionId: string) => ['cvs', 'report', versionId] as const,
  accessLog: ['cvs', 'access-log'] as const,
  extractedSkills: (cvId: string, versionId: string) => ['cvs', cvId, 'versions', versionId, 'extracted-skills'] as const,
};

const isProcessing = (cvs: Cv[] | undefined) =>
  (cvs ?? []).some((cv) => (cv.versions ?? []).some((v) => v.parseStatus === 'UPLOADED' || v.parseStatus === 'PARSING'));

/** GET /cvs — refetches every 5 s while a version is still being parsed (UPLOADED / PARSING). */
export function useMyCvs() {
  return useQuery({
    queryKey: cvKeys.list(),
    queryFn: () => apiClient<Cv[]>('/cvs'),
    refetchInterval: (q) => (isProcessing(q.state.data) ? 5000 : false),
  });
}

/** Signed download link (5 minutes) of one version: GET /cvs/:cvId/versions/:versionId. */
export function useCvDownloadUrl() {
  return useMutation({
    mutationFn: async ({ cvId, versionId }: { cvId: string; versionId: string }) =>
      (await apiClient<CvVersion>(`/cvs/${cvId}/versions/${versionId}`)).downloadUrl ?? null,
  });
}

/** GET /cvs/access-log — employers that opened the student's CV through an application. */
export function useCvAccessLog() {
  return useQuery({ queryKey: cvKeys.accessLog, queryFn: () => apiClient<CvAccessEntry[]>('/cvs/access-log') });
}

export function useCvExtractedSkills(cvId: string, versionId: string, enabled: boolean) {
  return useQuery({
    queryKey: cvKeys.extractedSkills(cvId, versionId),
    queryFn: () => apiClient<CvSkillExtraction>(`/cvs/${cvId}/versions/${versionId}/extracted-skills`),
    enabled: enabled && Boolean(cvId && versionId),
  });
}

export function useApplyExtractedCvSkills(cvId: string, versionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skills: Array<{ skillId: number; proficiency: number; years?: number }>) =>
      apiClient<void>(`/cvs/${cvId}/versions/${versionId}/apply-skills`, {
        method: 'POST',
        body: JSON.stringify({ skills }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile', 'me'] }),
        queryClient.invalidateQueries({ queryKey: cvKeys.extractedSkills(cvId, versionId) }),
      ]);
    },
  });
}

export function useCreateCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiClient<Cv>('/cvs', { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvKeys.list() });
    },
  });
}

export function useRenameCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cvId, name }: { cvId: string; name: string }) =>
      apiClient<Cv>(`/cvs/${cvId}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cvKeys.list() }),
  });
}

export function useDeleteCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cvId: string) => apiClient<void>(`/cvs/${cvId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cvKeys.list() }),
  });
}

/** Withdraws the AI-processing consent; the next upload shows the notice again (Core answers 428). */
export function useWithdrawConsent() {
  return useMutation({
    mutationFn: () => apiClient<void>('/cvs/consent', { method: 'DELETE' }),
  });
}

export function useGiveConsent() {
  return useMutation({
    mutationFn: () => apiClient<void>('/cvs/consent', { method: 'POST' }),
  });
}

export function useUploadCvVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cvId, file }: { cvId: string; file: File }) => {
      const formData = new FormData();
      formData.append('file', file);

      // Core returns 202 with { versionId, versionNo, parseStatus }
      return apiClient<{ versionId: string; versionNo: number; parseStatus: string }>(
        `/cvs/${cvId}/versions`,
        {
          method: 'POST',
          body: formData,
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvKeys.list() });
    },
  });
}
