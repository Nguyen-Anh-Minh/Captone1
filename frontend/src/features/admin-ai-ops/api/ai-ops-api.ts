import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** GET /admin/ai-ops (AdminAiOpsService.overview + queue depths). Never contains CV text. */
export interface AiOpsOverview {
  days: number;
  stuckAfterMinutes: number;
  cv: {
    uploads: number;
    byStatus: Record<'UPLOADED' | 'PARSING' | 'PARSED' | 'FAILED', number>;
    failureRate: number | null;
    stuck: number;
    parseMs: { samples: number; p50: number | null; p95: number | null; max: number | null };
    highlights: Record<string, number>;
    problems: {
      id: string; cvId: string; versionNo: number; status: string; error: string | null; uploadedAt: string;
      studentEmail: string | null; retryable: boolean;
    }[];
  };
  outbox: { pending: number; oldestPendingAt: string | null; maxAttempts: number; sentLast24h: number };
  aiJobs: {
    byType: Record<string, { PENDING: number; DONE: number; FAILED: number }>;
    recentFailures: { type: string; refKey: string; error: string | null; createdAt: string }[];
  };
  llm: { model: string; calls: number; failed: number; tokensIn: number; tokensOut: number; costUsd: number }[];
  errors: { type: string; code: string; count: number }[];
  aiService: { ok: boolean; latencyMs: number | null; detail: string | null };
  queues: { queue: string; ready: number | null; dead: number | null }[];
}

export const aiOpsKey = (days: number) => ['admin', 'ai-ops', days] as const;

export function useAiOps(days: number) {
  return useQuery({
    queryKey: aiOpsKey(days),
    queryFn: () => apiClient<AiOpsOverview>(`/admin/ai-ops?days=${days}`),
    refetchInterval: 30_000,
  });
}

export function useRetryCvParse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (versionId: string) =>
      apiClient<{ versionId: string; queued: boolean }>(`/admin/ai-ops/cv-versions/${versionId}/retry`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ai-ops'] }),
  });
}

/** GET /admin/ai-ops/okf-config: scoring configuration in use (read-only; a change is a new OKF version). */
export interface OkfConfig {
  mode: string;
  adapterVersion: string;
  ontology: { hash: string; relations: number };
  engine: {
    version: string;
    criteriaWeights: Record<string, number>;
    requirementWeights: { REQUIRED: number; PREFERRED: number };
    presenceShare: number;
    unverifiedPrior: number;
    minDomainSkills: number;
    sufficiency: { insufficientBelow: number; limitedBelow: number };
    confidenceBySource: Record<string, number>;
    sourceLabels: Record<string, string>;
    relevanceRules: Record<string, number>;
  } | null;
}

export function useOkfConfig() {
  return useQuery({ queryKey: ['admin', 'ai-ops', 'okf-config'], queryFn: () => apiClient<OkfConfig>('/admin/ai-ops/okf-config'), staleTime: 300_000 });
}

/** GET /admin/ai-ops/models (TC-AI-08): approved AI models / prompt versions + models the logs show running. */
export interface AiModelEntry {
  id: number; provider: string; model: string; modelVersion: string; promptVersion: string; purpose: string;
  status: 'ACTIVE' | 'RETIRED'; note: string | null; createdAt: string; retiredAt: string | null; createdByName: string | null;
}
export interface AiModelsResponse {
  models: AiModelEntry[];
  running: { providerModel: string; requestType: string; calls: number; lastSeen: string; registered: boolean }[];
}
export interface NewAiModel { provider: string; model: string; modelVersion?: string; promptVersion?: string; purpose: string; note?: string }

export function useAiModels() {
  return useQuery({ queryKey: ['admin', 'ai-models'] as const, queryFn: () => apiClient<AiModelsResponse>('/admin/ai-ops/models') });
}

export function useRegisterAiModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewAiModel) => apiClient<{ id: number }>('/admin/ai-ops/models', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ai-models'] }),
  });
}

export function useRetireAiModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiClient<{ id: number }>(`/admin/ai-ops/models/${id}/retire`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ai-models'] }),
  });
}

/** GET /admin/ai-ops/match-feedback (TC-JB-11): students' feedback on match scores. */
export interface MatchFeedbackSummary {
  days: number;
  counts: Record<'TOO_HIGH' | 'ABOUT_RIGHT' | 'TOO_LOW', number>;
  latest: { rating: 'TOO_HIGH' | 'ABOUT_RIGHT' | 'TOO_LOW'; note: string; feedbackAt: string; jobId: string | null; jobTitle: string | null; score: number | null; okfVersion: string | null }[];
}

export function useMatchFeedbackSummary(days: number) {
  return useQuery({
    queryKey: ['admin', 'match-feedback', days] as const,
    queryFn: () => apiClient<MatchFeedbackSummary>(`/admin/ai-ops/match-feedback?days=${days}`),
  });
}
