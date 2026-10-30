import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Read-only aggregate reports across modules; plain SQL keeps them in one round trip. */
@Injectable()
export class AdminStatsService {
  constructor(private readonly ds: DataSource) {}

  /** AD-05 */
  async stats() {
    const [row] = await this.ds.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role_id = 1) AS students,
        (SELECT COUNT(*) FROM users WHERE role_id = 2) AS businesses,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PUBLISHED') AS publishedJobs,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PENDING') AS pendingJobs,
        (SELECT COUNT(*) FROM applications) AS applications,
        (SELECT COUNT(*) FROM cv_versions) AS cvUploads`);
    return row;
  }

  /** AD-06: AI calls, cache hits and failures (no CV content is logged). */
  aiLogs() {
    return this.ds.query(`
      SELECT request_type AS type, COUNT(*) AS total,
             CAST(SUM(cache_hit) AS UNSIGNED) AS cacheHits,
             CAST(SUM(status = 'FAILED') AS UNSIGNED) AS failed,
             CAST(ROUND(AVG(latency_ms)) AS UNSIGNED) AS avgLatencyMs
        FROM ai_activity_logs WHERE created_at > UTC_TIMESTAMP(3) - INTERVAL 7 DAY
       GROUP BY request_type ORDER BY total DESC`);
  }
}
