import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** GET /admin/stats (AdminStatsService.stats). MySQL COUNT may arrive as text, so numbers are coerced. */
export interface AdminStats {
  students: number;
  businesses: number;
  publishedJobs: number;
  pendingJobs: number;
  applications: number;
  cvUploads: number;
}

/** GET /admin/ai-logs: AI calls of the last 7 days grouped by request type (latency percentiles, queue wait). */
export interface AiLogRow {
  type: string;
  total: number;
  cacheHits: number;
  failed: number;
  avgLatencyMs: number | null;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  /** Average time the triggering event waited in the queue (background work only). */
  avgQueueMs: number | null;
}

type Raw<T> = { [K in keyof T]: number | string | null };

const num = (v: number | string | null) => (v == null ? 0 : Number(v));

export const adminStatsKeys = {
  stats: ['admin', 'stats'] as const,
  aiLogs: ['admin', 'ai-logs'] as const,
};

export function useAdminStats() {
  return useQuery({
    queryKey: adminStatsKeys.stats,
    queryFn: async (): Promise<AdminStats> => {
      const r = await apiClient<Raw<AdminStats>>('/admin/stats');
      return {
        students: num(r.students),
        businesses: num(r.businesses),
        publishedJobs: num(r.publishedJobs),
        pendingJobs: num(r.pendingJobs),
        applications: num(r.applications),
        cvUploads: num(r.cvUploads),
      };
    },
  });
}

export function useAiLogs() {
  return useQuery({
    queryKey: adminStatsKeys.aiLogs,
    queryFn: async (): Promise<AiLogRow[]> => {
      const rows = await apiClient<(Raw<Omit<AiLogRow, 'type'>> & { type: string })[]>('/admin/ai-logs');
      return rows.map((r) => ({
        type: r.type,
        total: num(r.total),
        cacheHits: num(r.cacheHits),
        failed: num(r.failed),
        avgLatencyMs: r.avgLatencyMs == null ? null : Number(r.avgLatencyMs),
        p50LatencyMs: r.p50LatencyMs == null ? null : Number(r.p50LatencyMs),
        p95LatencyMs: r.p95LatencyMs == null ? null : Number(r.p95LatencyMs),
        avgQueueMs: r.avgQueueMs == null ? null : Number(r.avgQueueMs),
      }));
    },
  });
}

/** Item of GET /admin/queues: messages waiting and dead-lettered (null = queue not created yet). */
export interface QueueDepth { queue: string; ready: number | null; dead: number | null }

export function useQueueDepths() {
  return useQuery({
    queryKey: ['admin', 'queues'] as const,
    queryFn: () => apiClient<QueueDepth[]>('/admin/queues'),
    refetchInterval: 30_000,
  });
}
