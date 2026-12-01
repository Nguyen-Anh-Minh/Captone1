import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AssessmentAttempt, AttemptSummary, SkillLevels } from '../types';
import { assessmentKeys } from './keys';

/** GET /students/me/skill-levels — CV, declared and assessed levels kept apart. */
export function useSkillLevels() {
  return useQuery({
    queryKey: assessmentKeys.levels,
    queryFn: () => apiClient<SkillLevels>('/students/me/skill-levels'),
  });
}

export function useAssessmentHistory(skillId: number | null = null) {
  return useQuery({
    queryKey: assessmentKeys.history(skillId),
    queryFn: () => apiClient<AttemptSummary[]>(`/students/me/assessments${skillId ? `?skillId=${skillId}` : ''}`),
  });
}

export function useAssessment(id: string) {
  return useQuery({
    queryKey: assessmentKeys.attempt(id),
    queryFn: () => apiClient<AssessmentAttempt>(`/students/me/assessments/${encodeURIComponent(id)}`),
  });
}

/** HTTP 202 while the AI question bank of a skill is generated in the background (first attempt on that skill). */
interface BankPreparing { status: 'PREPARING'; jobId: string }
/** The bank exists but its industry requires a person to review AI content first (MASTER PROMPT ADDENDUM §13). */
interface BankPendingReview { status: 'PENDING_REVIEW' }

const BANK_POLL_MS = 5000;
const BANK_MAX_POLLS = 72; // 6 minutes

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * POST /students/me/assessments — returns the running attempt if one exists for the skill. For a skill without
 * a question bank yet, the server answers PREPARING and builds it in the background; the call is repeated every
 * 5 s until the attempt exists (the mutation stays pending meanwhile).
 */
export function useStartAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (skillId: number) => {
      for (let poll = 0; poll <= BANK_MAX_POLLS; poll++) {
        const out = await apiClient<AssessmentAttempt | BankPreparing | BankPendingReview>('/students/me/assessments', {
          method: 'POST', body: JSON.stringify({ skillId }),
        });
        if ('status' in out && out.status === 'PENDING_REVIEW') {
          throw new Error('Bộ câu hỏi của kỹ năng này đang chờ chuyên môn kiểm duyệt trước khi sử dụng. Vui lòng quay lại sau.');
        }
        if (!('jobId' in out)) return out as AssessmentAttempt;
        await sleep(BANK_POLL_MS);
      }
      throw new Error('AI vẫn đang soạn bộ câu hỏi cho kỹ năng này. Vui lòng quay lại sau ít phút.');
    },
    onSuccess: (attempt) => queryClient.setQueryData(assessmentKeys.attempt(attempt.id), attempt),
  });
}

/**
 * Grading changes the student's level, so every view built on levels is refetched:
 * skill levels, history and the roadmap (its items resolve levels at read time).
 */
export function useSubmitAssessment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: { questionId: number; answer: string | null }[]) =>
      apiClient<AssessmentAttempt>(`/students/me/assessments/${encodeURIComponent(id)}/submit`, {
        method: 'POST', body: JSON.stringify({ answers }),
      }),
    onSuccess: (attempt) => {
      queryClient.setQueryData(assessmentKeys.attempt(id), attempt);
      void queryClient.invalidateQueries({ queryKey: assessmentKeys.levels });
      void queryClient.invalidateQueries({ queryKey: ['assessments', 'history'] });
      void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
    },
  });
}
