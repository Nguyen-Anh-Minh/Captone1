import { DataSource, EntityManager, Repository } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { CvsService } from './cvs.service';
import { CvAccessLog } from './entities/cv-access-log.entity';
import { Cv, CvVersion } from './entities/cv.entity';

/**
 * TC-CV-CONCURRENT-001 (Scenario A, unit level): one student sends 10 CV files to the SAME CV at the same time.
 * No real system: an in-memory stand-in for the two MySQL behaviours the upload relies on —
 *  - each transaction reads MAX(version_no) when it runs (others' uncommitted rows are invisible), and
 *  - UNIQUE (cv_id, version_no) rejects a duplicate on insert (ER_DUP_ENTRY), rolling that transaction back.
 * The file goes to storage BEFORE the transaction (CvsService.upload), so the store keeps whatever was put.
 *
 * Expected (business rule: each accepted file = one new version of the student's single CV, BUSINESS_RULES §2):
 * all 10 accepted, versions 1..10 without gaps or duplicates, one `cv.uploaded` event each, no stored file without
 * a version.
 */
describe('TC-CV-CONCURRENT-001 — 10 concurrent uploads to one CV', () => {
  const N = 10;
  const pdf = (i: number) =>
    ({ mimetype: 'application/pdf', size: 2000 + i, originalname: `CV-${i}.pdf`, buffer: Buffer.from(`%PDF-1.7 cv ${i}`) }) as Express.Multer.File;

  let committed: { id: string; cvId: string; versionNo: number; checksum: string }[];
  let stored: string[];
  let events: string[];
  let service: CvsService;
  let enqueue: jest.SpyInstance;

  beforeEach(() => {
    committed = [];
    stored = [];
    events = [];
    let seq = 0;
    const tick = () => new Promise<void>((r) => setImmediate(r)); // lets the other requests interleave, as in a real server

    const locks = new Map<string, Promise<void>>();
    const transaction = async (fn: (em: EntityManager) => Promise<unknown>) => {
      const releases: (() => void)[] = [];
      const pending: typeof committed = [];
      const pendingEvents: string[] = [];
      const repo = {
        createQueryBuilder: () => {
          const qb = {
            select: () => qb,
            where: () => qb,
            getRawOne: async () => {
              await tick();
              const max = committed.filter((v) => v.cvId === 'cv1').reduce((m, v) => Math.max(m, v.versionNo), 0);
              return { max: String(max) };
            },
          };
          return qb;
        },
        create: (v: Partial<CvVersion>) => v,
        save: async (v: CvVersion) => {
          await tick();
          const row = { id: `v${++seq}`, cvId: v.cvId, versionNo: v.versionNo, checksum: v.checksum };
          pending.push(row);
          return { ...v, id: row.id };
        },
      };
            const lockQuery = async (_sql: string, params: string[]) => {
        // Row lock on `cvs` (SELECT ... FOR UPDATE): wait until the previous holder of this CV commits or rolls back.
        const key = params[0];
        const prev = locks.get(key) ?? Promise.resolve();
        let release!: () => void;
        const mine = new Promise<void>((r) => { release = r; });
        locks.set(key, prev.then(() => mine));
        await prev;
        releases.push(release);
        return [];
      };
      const em = { getRepository: () => repo, pendingEvents, query: lockQuery } as unknown as EntityManager;
      try {
      const out = await fn(em);
      await tick();
      // COMMIT: the unique key is checked against what is already committed.
      for (const row of pending) {
        if (committed.some((c) => c.cvId === row.cvId && c.versionNo === row.versionNo)) {
          // What mysql2 raises (TypeORM wraps it in QueryFailedError); the transaction is rolled back.
          throw Object.assign(new Error(`Duplicate entry 'cv1-${row.versionNo}' for key 'uq_cv_versions_cv_version'`), { code: 'ER_DUP_ENTRY' });
        }
      }
      committed.push(...pending);
      events.push(...pendingEvents);
      return out;
      } finally { releases.forEach((r) => r()); } // COMMIT/ROLLBACK releases the row lock
    };

    // The outbox row is written with the transaction's manager: keep it with that transaction until COMMIT.
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockImplementation(async (em: unknown, type: string) => {
      (em as { pendingEvents: string[] }).pendingEvents.push(type);
    });
    service = new CvsService(
      { transaction } as unknown as DataSource,
      { put: jest.fn(async (key: string) => { stored.push(key); }) } as unknown as StorageService,
      { hasAiConsent: jest.fn().mockResolvedValue(true) } as unknown as ProfileService,
      { findOneBy: jest.fn().mockResolvedValue({ id: 'cv1', studentId: 's1', deletedAt: null } as Cv) } as unknown as Repository<Cv>,
      {} as Repository<CvVersion>,
      { insert: jest.fn() } as unknown as Repository<CvAccessLog>,
      {} as AiClient,
    );
  });

  afterEach(() => enqueue.mockRestore());

  // FIXED 2026-11-28 by a row lock on `cvs` in CvsService.upload. Before: version_no = MAX+1 without a lock → 1 accepted,
  // 9 × ER_DUP_ENTRY → HTTP 500, 9 orphan files in storage. The mock's `query` models that lock.
  it('accepts all 10 files as versions 1..10, one event each, no stored file without a version', async () => {
    const results = await Promise.allSettled(Array.from({ length: N }, (_, i) => service.upload('s1', 'cv1', pdf(i + 1))));

    const accepted = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    const report = {
      accepted: accepted.length,
      rejected: rejected.length,
      errors: [...new Set(rejected.map((r) => (r.reason as Error).message.replace(/\d+/g, '#')))],
      versionNumbers: committed.map((v) => v.versionNo).sort((a, b) => a - b),
      filesStored: stored.length,
      orphanFiles: stored.length - committed.length,
      events: events.length,
    };
    // Printed so the test report shows what happened even when an assertion fails.
    console.log('TC-CV-CONCURRENT-001 (unit) →', JSON.stringify(report));

    expect(report.rejected).toBe(0);
    expect(report.versionNumbers).toEqual(Array.from({ length: N }, (_, i) => i + 1));
    expect(report.events).toBe(N);
    expect(report.orphanFiles).toBe(0);
  });

  it('control: the same 10 files one after another are all accepted as versions 1..10', async () => {
    for (let i = 1; i <= N; i++) await service.upload('s1', 'cv1', pdf(i));
    expect(committed.map((v) => v.versionNo)).toEqual(Array.from({ length: N }, (_, i) => i + 1));
    expect(stored.length).toBe(N);
    expect(events.length).toBe(N);
  });
});
