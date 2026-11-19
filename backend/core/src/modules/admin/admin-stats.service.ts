import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Read-only aggregate reports across modules; plain SQL keeps them in one round trip. */
@Injectable()
export class AdminStatsService {
  constructor(private readonly ds: DataSource) {}

  /** AD-05: totals (unchanged keys) + breakdowns and daily series for the Admin dashboard (Recharts). */
  async stats(days = 30) {
    const [totals] = await this.ds.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role_id = 1) AS students,
        (SELECT COUNT(*) FROM users WHERE role_id = 2) AS businesses,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PUBLISHED') AS publishedJobs,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PENDING') AS pendingJobs,
        (SELECT COUNT(*) FROM applications) AS applications,
        (SELECT COUNT(*) FROM cv_versions) AS cvUploads,
        (SELECT COUNT(*) FROM companies WHERE verification_status = 'PENDING') AS pendingCompanies,
        (SELECT COUNT(*) FROM companies WHERE verification_status = 'VERIFIED') AS verifiedCompanies,
        (SELECT COUNT(*) FROM users WHERE status = 'LOCKED') AS lockedUsers,
        (SELECT COUNT(*) FROM interviews WHERE status IN ('SCHEDULED','RESCHEDULED') AND scheduled_at > UTC_TIMESTAMP(3)) AS upcomingInterviews`);
    const byStatus: { status: string; total: number }[] = await this.ds.query(
      `SELECT status, COUNT(*) AS total FROM applications GROUP BY status ORDER BY total DESC`);
    const byField: { field: string; total: number }[] = await this.ds.query(
      `SELECT field, COUNT(*) AS total FROM job_postings WHERE status = 'PUBLISHED' GROUP BY field ORDER BY total DESC LIMIT 10`);
    const newUsers: { day: string; total: number }[] = await this.ds.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS total FROM users
        WHERE created_at >= UTC_DATE() - INTERVAL ? DAY GROUP BY day ORDER BY day`, [days - 1]);
    const newApplications: { day: string; total: number }[] = await this.ds.query(
      `SELECT DATE_FORMAT(applied_at, '%Y-%m-%d') AS day, COUNT(*) AS total FROM applications
        WHERE applied_at >= UTC_DATE() - INTERVAL ? DAY GROUP BY day ORDER BY day`, [days - 1]);
    return {
      ...numbers(totals),
      applicationsByStatus: byStatus.map((r) => ({ status: r.status, total: Number(r.total) })),
      jobsByField: byField.map((r) => ({ field: r.field, total: Number(r.total) })),
      daily: dailySeries(days, newUsers, newApplications),
    };
  }

  /** AD-06: AI calls, cache hits and failures (no CV content is logged). */
  /**
   * AI calls of the last 7 days per request type (CV_PIPELINE_PLAN P6): volume, failures, cache hits, latency
   * (average, median, 95th percentile) and the average queue wait before a worker picked the event up.
   */
  async aiLogs() {
    const rows: Record<string, unknown>[] = await this.ds.query(`
      WITH recent AS (
        SELECT request_type, status, cache_hit, latency_ms, queue_ms,
               ROW_NUMBER() OVER (PARTITION BY request_type ORDER BY latency_ms) AS rn,
               COUNT(*) OVER (PARTITION BY request_type) AS n
          FROM ai_activity_logs WHERE created_at > UTC_TIMESTAMP(3) - INTERVAL 7 DAY)
      SELECT request_type AS type, COUNT(*) AS total,
             CAST(SUM(cache_hit) AS UNSIGNED) AS cacheHits,
             CAST(SUM(status = 'FAILED') AS UNSIGNED) AS failed,
             CAST(ROUND(AVG(latency_ms)) AS UNSIGNED) AS avgLatencyMs,
             MIN(CASE WHEN rn >= CEIL(n * 0.5) THEN latency_ms END) AS p50LatencyMs,
             MIN(CASE WHEN rn >= CEIL(n * 0.95) THEN latency_ms END) AS p95LatencyMs,
             CAST(ROUND(AVG(queue_ms)) AS UNSIGNED) AS avgQueueMs
        FROM recent GROUP BY request_type ORDER BY total DESC`);
    return rows.map((r) => ({
      ...numbers({ total: r.total, cacheHits: r.cacheHits, failed: r.failed, avgLatencyMs: r.avgLatencyMs,
        p50LatencyMs: r.p50LatencyMs, p95LatencyMs: r.p95LatencyMs }),
      type: String(r.type),
      avgQueueMs: r.avgQueueMs === null || r.avgQueueMs === undefined ? null : Number(r.avgQueueMs),
    }));
  }
}

/** mysql2 may return COUNT(*) as string/BigInt-like values; the API always returns numbers. */
function numbers(row: Record<string, unknown>): Record<string, number> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));
}

/** One point per UTC day, zero-filled, oldest first. */
export function dailySeries(
  days: number, users: { day: string; total: number }[], applications: { day: string; total: number }[], today = new Date(),
) {
  const u = new Map(users.map((r) => [r.day, Number(r.total)]));
  const a = new Map(applications.map((r) => [r.day, Number(r.total)]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1 - i)));
    const day = d.toISOString().slice(0, 10);
    return { day, newUsers: u.get(day) ?? 0, newApplications: a.get(day) ?? 0 };
  });
}
