import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** GET /admin/stats?days= (AdminStatsService.stats). Every number is a live COUNT; definitions in the service. */
export interface AdminStats {
  totalUsers: number;
  students: number;
  businesses: number;
  admins: number;
  activeUsers: number;
  pendingUsers: number;
  lockedUsers: number;
  deletedUsers: number;
  companies: number;
  pendingCompanies: number;
  verifiedCompanies: number;
  totalJobs: number;
  publishedJobs: number;
  pendingJobs: number;
  applications: number;
  cvUploads: number;
  cvParsed: number;
  cvFailed: number;
  cvProcessing: number;
  assessments: number;
  matches: number;
  upcomingInterviews: number;
  period: { days: number; newUsers: number; newApplications: number; cvUploads: number; cvFailed: number; jobsPublished: number };
  applicationsByStatus: { status: string; total: number }[];
  jobsByField: { field: string; total: number }[];
  jobsBySector: { sector: string; total: number }[];
  daily: { day: string; newUsers: number; newApplications: number }[];
  recentActivity: { action: string; targetType: string; targetId: string | null; outcome: string; actorName: string | null; createdAt: string }[];
}

export type StatsPeriod = 7 | 30 | 90;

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

export function useAdminStats(days: StatsPeriod) {
  return useQuery({
    queryKey: [...adminStatsKeys.stats, days] as const,
    queryFn: () => apiClient<AdminStats>(`/admin/stats?days=${days}`),
    placeholderData: keepPreviousData,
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
