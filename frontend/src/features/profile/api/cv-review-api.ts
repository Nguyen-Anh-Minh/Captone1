import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { CvHighlights } from '../types';

/** The sections a student can correct and confirm (docs/CV_REVIEW_CONFIRM_PLAN.md). */
export type ReviewedCv = Pick<CvHighlights, 'education' | 'experience' | 'certifications'>;

/** GET /students/me/cv-review (CvReviewService.get). */
export interface CvReview {
  cvVersionId: string | null;
  status: 'READY' | 'PENDING' | 'FAILED' | 'SKIPPED' | null;
  /** What the AI read from the current CV (null while it is still being read). */
  ai: ReviewedCv | null;
  /** The student's saved copy for this CV version: a draft (confirmedAt null) or confirmed. */
  saved: ReviewedCv | null;
  rowVersion: number;
  confirmedAt: string | null;
  /** Last confirmed copy of an OLDER CV version, offered for reuse when nothing is saved for this one. */
  previous: { data: ReviewedCv; confirmedAt: string } | null;
}

export const cvReviewKey = ['profile', 'cv-review'] as const;

export function useCvReview() {
  return useQuery({ queryKey: cvReviewKey, queryFn: () => apiClient<CvReview>('/students/me/cv-review'), retry: false });
}

export function useSaveCvReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { cvVersionId: string; rowVersion: number; data: ReviewedCv; confirm: boolean }) =>
      apiClient<{ cvVersionId: string; saved: ReviewedCv; rowVersion: number; confirmedAt: string | null }>(
        '/students/me/cv-review', { method: 'PUT', body: JSON.stringify(body) },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: cvReviewKey });
      // The profile shows the confirmed copy instead of the AI reading.
      qc.invalidateQueries({ queryKey: ['profile', 'cv-highlights'] });
    },
  });
}
