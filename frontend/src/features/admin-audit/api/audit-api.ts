import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export type AuditOutcome = 'SUCCESS' | 'DENIED' | 'FAILED';

/** Row of GET /admin/audit-logs (AuditService.search). The summary never holds passwords, tokens or CV text. */
export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  outcome: AuditOutcome;
  requestId: string | null;
  summary: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditQuery {
  action?: string;
  targetType?: string;
  outcome?: AuditOutcome;
  from?: string;
  to?: string;
  page: number;
  size: 20 | 50 | 100;
}

export function useAuditLogs(q: AuditQuery) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  return useQuery({
    queryKey: ['admin', 'audit-logs', q] as const,
    queryFn: () => apiClient<{ items: AuditLog[]; total: number }>(`/admin/audit-logs?${p}`),
    placeholderData: keepPreviousData,
  });
}

export function useAuditActions() {
  return useQuery({
    queryKey: ['admin', 'audit-logs', 'actions'] as const,
    queryFn: () => apiClient<string[]>('/admin/audit-logs/actions'),
    staleTime: 60_000,
  });
}
