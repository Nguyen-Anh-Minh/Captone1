-- M10: p50/p95 of each AI stage from ai_activity_logs (read-only). Last 30 days, successful calls only.
-- Run: docker exec -i sscip-mysql-1 sh -c 'mysql -t -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < scripts/e2e/ai-stages.sql
WITH l AS (
  SELECT request_type, cache_hit, latency_ms,
         ROW_NUMBER() OVER (PARTITION BY request_type, cache_hit ORDER BY latency_ms) AS rn,
         COUNT(*)     OVER (PARTITION BY request_type, cache_hit) AS n
  FROM ai_activity_logs
  WHERE status = 'SUCCESS' AND created_at >= NOW() - INTERVAL 30 DAY)
SELECT request_type AS stage, IF(cache_hit, 'cache hit', 'computed') AS path, MAX(n) AS n,
       MIN(CASE WHEN rn >= CEIL(0.50 * n) THEN latency_ms END) AS p50_ms,
       MIN(CASE WHEN rn >= CEIL(0.95 * n) THEN latency_ms END) AS p95_ms,
       MAX(latency_ms) AS max_ms
FROM l GROUP BY request_type, cache_hit ORDER BY request_type, cache_hit;
SELECT request_type AS stage, status, COUNT(*) AS n FROM ai_activity_logs
WHERE created_at >= NOW() - INTERVAL 30 DAY GROUP BY request_type, status ORDER BY request_type, status;
