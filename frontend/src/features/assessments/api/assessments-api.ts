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

/** POST /students/me/assessments — returns the running attempt if one exists for the skill. */
export function useStartAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skillId: number) =>
      apiClient<AssessmentAttempt>('/students/me/assessments', { method: 'POST', body: JSON.stringify({ skillId }) }),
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
