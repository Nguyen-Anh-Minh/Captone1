import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import * as outbox from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';
import { AdminAiOpsService, percentile } from './admin-ai-ops.service';

const ADMIN = { id: 'a1', role: 'ADMIN' };

describe('AdminAiOpsService', () => {
  let audit: { record: jest.Mock };
  let ai: { get: jest.Mock };
  let enqueue: jest.SpyInstance;

  beforeEach(() => {
    audit = { record: jest.fn() };
    ai = { get: jest.fn().mockResolvedValue({ status: 'ok' }) };
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
  });
  afterEach(() => enqueue.mockRestore());

  it('health: AI answering but with queue consumers disconnected is not ok', async () => {
    const svc = new AdminAiOpsService({} as DataSource, ai as unknown as AiClient, audit as unknown as AuditService);
    ai.get.mockResolvedValueOnce({ status: 'degraded: queue consumers not connected' });
    const h = await svc.health();
    expect(h.ok).toBe(false);
    expect(h.detail).toMatch(/degraded/);
    ai.get.mockResolvedValueOnce({ status: 'ok' });
    expect((await svc.health()).ok).toBe(true);
  });

  it('percentile: nearest rank, null when empty', () => {
    expect(percentile([], 0.5)).toBeNull();
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(20);
    expect(percentile([10, 20, 30, 40], 0.95)).toBe(40);
  });

  it('overview: aggregates CV statuses, durations, outbox, jobs, LLM usage; AI down does not break it', async () => {
    ai.get.mockRejectedValue(new Error('AI Service unavailable'));
    const answers: [RegExp, unknown[]][] = [
      [/GROUP BY parse_status/, [{ s: 'PARSED', c: '8' }, { s: 'FAILED', c: '2' }]],
      [/SELECT COUNT\(\*\) AS c FROM cv_versions/, [{ c: '1' }]],
      [/TIMESTAMPDIFF/, [{ ms: '3000' }, { ms: '1000' }, { ms: '2000' }]],
      [/highlightsStatus/, [{ s: 'READY', c: 7 }, { s: 'SKIPPED', c: 1 }]],
      [/JOIN users u/, [{ id: 'v1', cvId: 'c1', versionNo: 1, status: 'FAILED', error: 'x', uploadedAt: 't', studentEmail: 's@x' },
        { id: 'v2', cvId: 'c2', versionNo: 1, status: 'PARSING', error: null, uploadedAt: 't', studentEmail: null }]],
      [/FROM outbox_events WHERE status = 'PENDING'/, [{ pending: '3', oldest: 'o', maxAttempts: 2, sent24h: '40' }]],
      [/GROUP BY type, status/, [{ type: 'LEARNING_PLAN', status: 'FAILED', c: 1 }]],
      [/ai_jobs\s+WHERE status = 'FAILED'/, []],
      [/llm_called = TRUE/, [{ model: 'gemini', calls: '5', failed: '1', tokensIn: '100', tokensOut: '50', costUsd: '0.0123456' }]],
      [/error_code/, [{ type: 'CV_ENRICH', code: 'TIMEOUT', c: '1' }]],
    ];
    const ds = { query: jest.fn(async (sql: string) => answers.find(([re]) => re.test(sql))?.[1] ?? []) };
    const svc = new AdminAiOpsService(ds as unknown as DataSource, ai as unknown as AiClient, audit as unknown as AuditService);
    const r = await svc.overview(7);
    expect(r.cv.uploads).toBe(10);
    expect(r.cv.failureRate).toBeCloseTo(0.2);
    expect(r.cv.stuck).toBe(1);
    expect(r.cv.parseMs).toEqual({ samples: 3, p50: 2000, p95: 3000, max: 3000 });
    expect(r.cv.problems.map((p) => p.retryable)).toEqual([true, false]);
    expect(r.outbox).toEqual({ pending: 3, oldestPendingAt: 'o', maxAttempts: 2, sentLast24h: 40 });
    expect(r.aiJobs.byType.LEARNING_PLAN.FAILED).toBe(1);
    expect(r.llm[0]).toEqual(expect.objectContaining({ calls: 5, costUsd: 0.0123 }));
    expect(r.aiService.ok).toBe(false);
    // The window is clamped and inlined as a number only.
    expect(ds.query.mock.calls.some(([sql]: [string]) => /INTERVAL 7 DAY/.test(sql))).toBe(true);
  });

  it('okfConfig reads the AI Service configuration (read-only)', async () => {
    ai.get.mockResolvedValue({ engine: { version: 'okf-2.0.0' } });
    const svc = new AdminAiOpsService({} as unknown as DataSource, ai as unknown as AiClient, audit as unknown as AuditService);
    expect(await svc.okfConfig()).toEqual({ engine: { version: 'okf-2.0.0' } });
    expect(ai.get).toHaveBeenCalledWith('/internal/ai/okf/config', 5000);
  });

  const retrySvc = (row: Record<string, unknown> | undefined) => {
    const em = { query: jest.fn().mockResolvedValue(row ? [row] : []) } as unknown as EntityManager;
    const ds = { transaction: (fn: (e: EntityManager) => unknown) => fn(em) };
    return new AdminAiOpsService(ds as unknown as DataSource, ai as unknown as AiClient, audit as unknown as AuditService);
  };
  const base = { storageKey: 'cv/s/k', mimeType: 'application/pdf', purgedAt: null, deletedAt: null, stale: 0 };

  it('retry: FAILED → re-enqueues cv.uploaded and audits', async () => {
    await expect(retrySvc({ ...base, status: 'FAILED' }).retryParse(ADMIN, 'v1')).resolves.toEqual({ versionId: 'v1', queued: true });
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'cv.uploaded', { cvVersionId: 'v1', storageKey: 'cv/s/k', mimeType: 'application/pdf' });
    expect(audit.record.mock.calls[0][0]).toEqual(expect.objectContaining({ action: 'CV_PARSE_RETRY', targetType: 'CV_VERSION', summary: { from: 'FAILED' } }));
  });

  it('retry: stuck UPLOADED is allowed, fresh UPLOADED / PARSING / PARSED are refused and audited DENIED', async () => {
    await retrySvc({ ...base, status: 'UPLOADED', stale: 1 }).retryParse(ADMIN, 'v1');
    expect(enqueue).toHaveBeenCalledTimes(1);
    for (const row of [{ status: 'UPLOADED', stale: 0 }, { status: 'PARSING', stale: 1 }, { status: 'PARSED', stale: 1 }]) {
      await expect(retrySvc({ ...base, ...row }).retryParse(ADMIN, 'v1')).rejects.toBeInstanceOf(ConflictException);
    }
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(audit.record.mock.calls.filter(([e]) => e.outcome === 'DENIED')).toHaveLength(3);
  });

  it('retry: unknown version 404; purged or deleted CV 409 without enqueue', async () => {
    await expect(retrySvc(undefined).retryParse(ADMIN, 'v1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(retrySvc({ ...base, status: 'FAILED', purgedAt: new Date() }).retryParse(ADMIN, 'v1')).rejects.toBeInstanceOf(ConflictException);
    await expect(retrySvc({ ...base, status: 'FAILED', deletedAt: new Date() }).retryParse(ADMIN, 'v1')).rejects.toBeInstanceOf(ConflictException);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
