import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiDownload } from '@/lib/api-client';
import type { AuditEntry, DuplicatePair, ImportReport, KnowledgeOverview, KProposal, KRelation, KSkill, TreeNode } from '../types';

const BASE = '/admin/knowledge';
export const knowledgeKeys = {
  all: ['knowledge'] as const,
  overview: ['knowledge', 'overview'] as const,
  tree: (id: number) => ['knowledge', 'tree', id] as const,
  nodeSkills: (id: number) => ['knowledge', 'node-skills', id] as const,
  skills: (q: Record<string, unknown>) => ['knowledge', 'skills', q] as const,
  relations: (q: Record<string, unknown>) => ['knowledge', 'relations', q] as const,
  proposals: (status: string) => ['knowledge', 'proposals', status] as const,
  duplicates: ['knowledge', 'duplicates'] as const,
  audit: (q: Record<string, unknown>) => ['knowledge', 'audit', q] as const,
};
const qs = (q: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
  return p.toString() ? `?${p}` : '';
};

export const useKnowledgeOverview = () => useQuery({ queryKey: knowledgeKeys.overview, queryFn: () => apiClient<KnowledgeOverview>(`${BASE}/overview`) });
export const useIndustryTree = (id: number | null) => useQuery({
  queryKey: knowledgeKeys.tree(id ?? 0), queryFn: () => apiClient<TreeNode[]>(`${BASE}/industries/${id}/tree`), enabled: Boolean(id),
});
export const useNodeSkills = (id: number | null) => useQuery({
  queryKey: knowledgeKeys.nodeSkills(id ?? 0), queryFn: () => apiClient<{ id: number; name: string; category: string | null; industry: string | null }[]>(`${BASE}/nodes/${id}/skills`), enabled: Boolean(id),
});
export const useKSkills = (q: { q?: string; industry?: string; filter?: string; page?: number }) => useQuery({
  queryKey: knowledgeKeys.skills(q), queryFn: () => apiClient<{ items: KSkill[]; total: number; page: number; size: number }>(`${BASE}/skills${qs({ ...q, size: 30 })}`),
  placeholderData: keepPreviousData,
});
export const useKRelations = (q: { q?: string; skillId?: number; filter?: string }) => useQuery({
  queryKey: knowledgeKeys.relations(q), queryFn: () => apiClient<KRelation[]>(`${BASE}/relations${qs(q)}`), placeholderData: keepPreviousData,
});
export const useProposals = (status: string) => useQuery({ queryKey: knowledgeKeys.proposals(status), queryFn: () => apiClient<KProposal[]>(`${BASE}/proposals?status=${status}`) });
export const useDuplicates = (enabled: boolean) => useQuery({ queryKey: knowledgeKeys.duplicates, queryFn: () => apiClient<DuplicatePair[]>(`${BASE}/duplicates`), enabled });
export const useAudit = (q: { entity?: string; entityId?: string; page?: number }) => useQuery({
  queryKey: knowledgeKeys.audit(q), queryFn: () => apiClient<AuditEntry[]>(`${BASE}/audit${qs(q)}`), placeholderData: keepPreviousData,
});

/** Every write: same call shape, refreshes the whole knowledge cache (small data). */
export function useKnowledgeWrite<TBody, TOut = unknown>(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: (b: TBody) => string, body?: (b: TBody) => unknown) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: TBody) => apiClient<TOut>(`${BASE}${path(b)}`, { method, body: body ? JSON.stringify(body(b)) : undefined }),
    onSuccess: () => qc.invalidateQueries({ queryKey: knowledgeKeys.all }),
  });
}

export function useImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { format: 'json' | 'csv'; dryRun: boolean; csv?: string; skills?: unknown[]; relations?: unknown[] }) =>
      apiClient<ImportReport>(`${BASE}/import`, { method: 'POST', body: JSON.stringify(b) }),
    onSuccess: (r) => { if (!r.dryRun) void qc.invalidateQueries({ queryKey: knowledgeKeys.all }); },
  });
}

export async function downloadExport(format: 'json' | 'csv') {
  const blob = await apiDownload(`${BASE}/export?format=${format}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = format === 'csv' ? 'skills.csv' : 'knowledge-base.json';
  a.click();
  URL.revokeObjectURL(url);
}
