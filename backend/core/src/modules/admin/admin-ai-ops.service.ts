import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';

/** A CV still UPLOADED / PARSING after this long is shown as stuck (the parse normally takes seconds). */
export const STUCK_AFTER_MINUTES = 15;
const LIST_LIMIT = 20;

export interface Actor { id: string; role: string }

/** p-th percentile (0-1) of an ascending list, nearest-rank; null for an empty list. */
export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/**
 * Admin "Vận hành AI" (MASTER PROMPT §22, M9 AI ops): health of the CV pipeline, outbox, background AI jobs, LLM usage
 * and the AI Service, from the tables the system already writes. Read-only except one action: put a FAILED (or stuck
 * UPLOADED) CV version back on the parse queue. Never returns CV text; parse errors are system messages.
 */
@Injectable()
export class AdminAiOpsService {
  constructor(
    private readonly ds: DataSource,
    private readonly ai: AiClient,
    private readonly audit: AuditService,
  ) {}

  async overview(days: number) {
    const since = `UTC_TIMESTAMP(3) - INTERVAL ${Math.max(1, Math.min(90, Math.floor(days)))} DAY`;
    const [statusRows, stuckRows, durationRows, highlightRows, problemRows, outboxRows, aiJobRows, aiJobFailRows, llmRows, errorRows, health] =
      await Promise.all([
        this.ds.query(`SELECT parse_status AS s, COUNT(*) AS c FROM cv_versions WHERE uploaded_at > ${since} GROUP BY parse_status`),
        this.ds.query(
          `SELECT COUNT(*) AS c FROM cv_versions
            WHERE parse_status IN ('UPLOADED','PARSING') AND purged_at IS NULL AND uploaded_at < UTC_TIMESTAMP(3) - INTERVAL ? MINUTE`,
          [STUCK_AFTER_MINUTES]),
        this.ds.query(
          `SELECT TIMESTAMPDIFF(MICROSECOND, uploaded_at, parsed_at) DIV 1000 AS ms FROM cv_versions
            WHERE parsed_at IS NOT NULL AND parse_status = 'PARSED' AND uploaded_at > ${since}
            ORDER BY uploaded_at DESC LIMIT 5000`),
        this.ds.query(
          `SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(parsed_data, '$.highlightsStatus')), 'NONE') AS s, COUNT(*) AS c
             FROM cv_versions WHERE parse_status = 'PARSED' AND uploaded_at > ${since} GROUP BY s`),
        this.ds.query(
          `SELECT v.id, v.cv_id AS cvId, v.version_no AS versionNo, v.parse_status AS status, v.parse_error AS error,
                  v.uploaded_at AS uploadedAt, u.email AS studentEmail
             FROM cv_versions v JOIN cvs c ON c.id = v.cv_id JOIN users u ON u.id = c.student_id
            WHERE v.purged_at IS NULL AND c.deleted_at IS NULL
              AND (v.parse_status = 'FAILED'
                   OR (v.parse_status IN ('UPLOADED','PARSING') AND v.uploaded_at < UTC_TIMESTAMP(3) - INTERVAL ? MINUTE))
            ORDER BY v.uploaded_at DESC LIMIT ${LIST_LIMIT}`,
          [STUCK_AFTER_MINUTES]),
        this.ds.query(
          `SELECT COUNT(*) AS pending, MIN(created_at) AS oldest, COALESCE(MAX(attempts), 0) AS maxAttempts,
                  (SELECT COUNT(*) FROM outbox_events WHERE status = 'SENT' AND sent_at > UTC_TIMESTAMP(3) - INTERVAL 1 DAY) AS sent24h
             FROM outbox_events WHERE status = 'PENDING'`),
        this.ds.query(`SELECT type, status, COUNT(*) AS c FROM ai_jobs WHERE created_at > ${since} GROUP BY type, status`),
        this.ds.query(
          `SELECT type, ref_key AS refKey, error, created_at AS createdAt FROM ai_jobs
            WHERE status = 'FAILED' AND created_at > ${since} ORDER BY created_at DESC LIMIT 10`),
        this.ds.query(
          `SELECT COALESCE(provider_model, '—') AS model, COUNT(*) AS calls, CAST(SUM(status = 'FAILED') AS UNSIGNED) AS failed,
                  COALESCE(SUM(tokens_in), 0) AS tokensIn, COALESCE(SUM(tokens_out), 0) AS tokensOut,
                  COALESCE(SUM(cost_usd), 0) AS costUsd
             FROM ai_activity_logs WHERE llm_called = TRUE AND created_at > ${since}
            GROUP BY provider_model ORDER BY calls DESC`),
        this.ds.query(
          `SELECT request_type AS type, COALESCE(error_code, 'UNKNOWN') AS code, COUNT(*) AS c FROM ai_activity_logs
            WHERE status = 'FAILED' AND created_at > ${since} GROUP BY request_type, code ORDER BY c DESC LIMIT 10`),
        this.health(),
      ]);

    const byStatus: Record<string, number> = { UPLOADED: 0, PARSING: 0, PARSED: 0, FAILED: 0 };
    for (const r of statusRows as { s: string; c: unknown }[]) byStatus[r.s] = n(r.c);
    const uploads = Object.values(byStatus).reduce((a, b) => a + b, 0);
    const durations = (durationRows as { ms: unknown }[]).map((r) => n(r.ms)).filter((v) => v >= 0).sort((a, b) => a - b);
    const highlights: Record<string, number> = {};
    for (const r of highlightRows as { s: string; c: unknown }[]) highlights[r.s] = n(r.c);
    const ob = (outboxRows as Record<string, unknown>[])[0] ?? {};
    const aiJobs: Record<string, Record<string, number>> = {};
    for (const r of aiJobRows as { type: string; status: string; c: unknown }[]) {
      (aiJobs[r.type] ??= { PENDING: 0, DONE: 0, FAILED: 0 })[r.status] = n(r.c);
    }

    return {
      days,
      stuckAfterMinutes: STUCK_AFTER_MINUTES,
      cv: {
        uploads,
        byStatus,
        failureRate: uploads ? byStatus.FAILED / uploads : null,
        stuck: n((stuckRows as { c: unknown }[])[0]?.c),
        parseMs: { samples: durations.length, p50: percentile(durations, 0.5), p95: percentile(durations, 0.95), max: durations.length ? durations[durations.length - 1] : null },
        highlights,
        problems: (problemRows as Record<string, unknown>[]).map((r) => ({
          id: String(r.id), cvId: String(r.cvId), versionNo: n(r.versionNo), status: String(r.status),
          error: (r.error as string | null) ?? null, uploadedAt: r.uploadedAt, studentEmail: (r.studentEmail as string | null) ?? null,
          retryable: r.status === 'FAILED' || r.status === 'UPLOADED',
        })),
      },
      outbox: {
        pending: n(ob.pending), oldestPendingAt: ob.oldest ?? null, maxAttempts: n(ob.maxAttempts), sentLast24h: n(ob.sent24h),
      },
      aiJobs: {
        byType: aiJobs,
        recentFailures: (aiJobFailRows as Record<string, unknown>[]).map((r) => ({
          type: String(r.type), refKey: String(r.refKey), error: (r.error as string | null) ?? null, createdAt: r.createdAt,
        })),
      },
      llm: (llmRows as Record<string, unknown>[]).map((r) => ({
        model: String(r.model), calls: n(r.calls), failed: n(r.failed), tokensIn: n(r.tokensIn), tokensOut: n(r.tokensOut),
        costUsd: Math.round(n(r.costUsd) * 10000) / 10000,
      })),
      errors: (errorRows as Record<string, unknown>[]).map((r) => ({ type: String(r.type), code: String(r.code), count: n(r.c) })),
      aiService: health,
    };
  }

  /** AI Service reachability and latency; never throws (the page must render when AI is down). */
  async health(): Promise<{ ok: boolean; latencyMs: number | null; detail: string | null }> {
    const started = Date.now();
    try {
      const res = await this.ai.get<Record<string, unknown>>('/health', 3000);
      // The AI answers 200 but reports "degraded: ..." when its queue consumers are not connected (06/12 incident).
      const status = typeof res?.status === 'string' ? res.status : 'ok';
      return { ok: status === 'ok', latencyMs: Date.now() - started, detail: status };
    } catch (e) {
      return { ok: false, latencyMs: null, detail: (e as Error).message?.slice(0, 200) ?? 'unreachable' };
    }
  }

  /** Scoring configuration in use, read from the AI Service (read-only; a change is a new OKF version). */
  okfConfig() {
    return this.ai.get<Record<string, unknown>>('/internal/ai/okf/config', 5000);
  }

  /**
   * Puts one CV version back on the parse queue (`cv.uploaded`). Allowed for FAILED, or UPLOADED for longer than
   * STUCK_AFTER_MINUTES (event lost). Not for PARSING: a worker may still own it. The AI claims UPLOADED/FAILED
   * atomically, so a double retry parses once. Audited as CV_PARSE_RETRY.
   */
  async retryParse(actor: Actor, versionId: string) {
    return this.ds.transaction(async (em) => {
      const rows: { status: string; storageKey: string; mimeType: string; purgedAt: Date | null; deletedAt: Date | null; stale: number }[] =
        await em.query(
          `SELECT v.parse_status AS status, v.storage_key AS storageKey, v.mime_type AS mimeType, v.purged_at AS purgedAt,
                  c.deleted_at AS deletedAt, (v.uploaded_at < UTC_TIMESTAMP(3) - INTERVAL ? MINUTE) AS stale
             FROM cv_versions v JOIN cvs c ON c.id = v.cv_id WHERE v.id = ? FOR UPDATE`,
          [STUCK_AFTER_MINUTES, versionId]);
      const v = rows[0];
      if (!v) throw new NotFoundException();
      if (v.purgedAt || v.deletedAt) throw new ConflictException('CV đã bị xoá, không đọc lại được.');
      const retryable = v.status === 'FAILED' || (v.status === 'UPLOADED' && Number(v.stale) === 1);
      if (!retryable) {
        await this.audit.record({
          actorId: actor.id, actorRole: actor.role, action: 'CV_PARSE_RETRY', targetType: 'CV_VERSION', targetId: versionId,
          outcome: 'DENIED', summary: { status: v.status },
        });
        throw new ConflictException(v.status === 'PARSED'
          ? 'CV này đã đọc xong.'
          : 'CV đang được xử lý; chỉ thử lại khi đã lỗi hoặc bị kẹt quá thời gian.');
      }
      await enqueueEvent(em, 'cv.uploaded', { cvVersionId: versionId, storageKey: v.storageKey, mimeType: v.mimeType });
      await this.audit.record({
        actorId: actor.id, actorRole: actor.role, action: 'CV_PARSE_RETRY', targetType: 'CV_VERSION', targetId: versionId,
        summary: { from: v.status },
      }, em);
      return { versionId, queued: true };
    });
  }
}
