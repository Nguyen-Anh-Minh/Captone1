export const assessmentKeys = {
  all: ['assessments'] as const,
  levels: ['assessments', 'skill-levels'] as const,
  history: (skillId: number | null) => ['assessments', 'history', skillId ?? 'ALL'] as const,
  attempt: (id: string) => ['assessments', 'attempt', id] as const,
};
