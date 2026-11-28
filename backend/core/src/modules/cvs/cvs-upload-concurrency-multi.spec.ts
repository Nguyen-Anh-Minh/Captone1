import { createHash } from 'crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { CvsService } from './cvs.service';
import { CvAccessLog } from './entities/cv-access-log.entity';
import { Cv, CvVersion } from './entities/cv.entity';

/**
 * TC-CV-CONCURRENT-001 (Scenario B, unit level): 10 DIFFERENT student accounts each upload one CV file at the same time.
 * No real system: the same in-memory MySQL stand-in as Scenario A —
 *  - each transaction reads MAX(version_no) for ITS cv_id when it runs (uncommitted rows of others are invisible),
 *  - UNIQUE (cv_id, version_no) is checked at COMMIT (ER_DUP_ENTRY → rollback),
 *  - storage.put happens before the transaction, exactly as in CvsService.upload.
 *
 * Expected: all 10 accepted; each student's CV gets exactly version 1 holding THAT student's file (checksum);
 * every file is stored under its owner's prefix; one `cv.uploaded` event per upload; no orphan file;
 * and a student cannot upload into another student's CV (403). No product code is changed by this test.
 */
describe('TC-CV-CONCURRENT-001 — 10 accounts upload at the same time', () => {
  const N = 10;
  const students = Array.from({ length: N }, (_, i) => `s${String(i + 1).padStart(2, '0')}`);
  const cvOf = (s: string) => `cv-${s}`;
  const pdf = (s: string) =>
    ({ mimetype: 'application/pdf', size: 3000, originalname: `CV-${s}.pdf`, buffer: Buffer.from(`%PDF-1.7 cv of ${s}`) }) as Express.Multer.File;
  const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

  let committed: { id: string; cvId: string; versionNo: number; checksum: string; storageKey: string }[];
  let stored: string[];
  let events: { type: string; cvVersionId: string; storageKey: string }[];
  let service: CvsService;
  let enqueue: jest.SpyInstance;

  beforeEach(() => {
    committed = [];
    stored = [];
    events = [];
    let seq = 0;
    const tick = () => new Promise<void>((r) => setImmediate(r)); // lets the requests interleave

    const locks = new Map<string, Promise<void>>();
    const transaction = async (fn: (em: EntityManager) => Promise<unknown>) => {
      const releases: (() => void)[] = [];
      const pending: typeof committed = [];
      const pendingEvents: typeof events = [];
      let cvIdParam = '';
      const repo = {
        createQueryBuilder: () => {
          const qb = {
            select: () => qb,
            where: (_sql: string, p: { cvId: string }) => { cvIdParam = p.cvId; return qb; },
            getRawOne: async () => {
              await tick();
              const max = committed.filter((v) => v.cvId === cvIdParam).reduce((m, v) => Math.max(m, v.versionNo), 0);
              return { max: String(max) };
            },
          };
          return qb;
        },
        create: (v: Partial<CvVersion>) => v,
        save: async (v: CvVersion) => {
          await tick();
          const row = { id: `v${++seq}`, cvId: v.cvId, versionNo: v.versionNo, checksum: v.checksum, storageKey: v.storageKey };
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
      for (const row of pending) {
        if (committed.some((c) => c.cvId === row.cvId && c.versionNo === row.versionNo)) {
          throw Object.assign(new Error(`Duplicate entry '${row.cvId}-${row.versionNo}' for key 'uq_cv_versions_cv_version'`), { code: 'ER_DUP_ENTRY' });
        }
      }
      committed.push(...pending);
      events.push(...pendingEvents);
      return out;
      } finally { releases.forEach((r) => r()); } // COMMIT/ROLLBACK releases the row lock
    };

    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockImplementation(async (em: unknown, type: string, payload: unknown) => {
      const p = payload as { cvVersionId: string; storageKey: string };
      (em as { pendingEvents: typeof events }).pendingEvents.push({ type, cvVersionId: p.cvVersionId, storageKey: p.storageKey });
    });

    // Each student owns exactly one active CV (created before the test, as the real script does after registering).
    const cvs = new Map(students.map((s) => [cvOf(s), { id: cvOf(s), studentId: s, deletedAt: null } as Cv]));
    service = new CvsService(
      { transaction } as unknown as DataSource,
      { put: jest.fn(async (key: string) => { await tick(); stored.push(key); }) } as unknown as StorageService,
      { hasAiConsent: jest.fn().mockResolvedValue(true) } as unknown as ProfileService,
      { findOneBy: jest.fn(async ({ id }: { id: string }) => cvs.get(id) ?? null) } as unknown as Repository<Cv>,
      {} as Repository<CvVersion>,
      { insert: jest.fn() } as unknown as Repository<CvAccessLog>,
      {} as AiClient,
    );
  });

  afterEach(() => enqueue.mockRestore());

  it('accepts all 10, each CV gets version 1 with its own file, files stored under the owner, one event each', async () => {
    const results = await Promise.allSettled(students.map((s) => service.upload(s, cvOf(s), pdf(s))));

    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    const perStudent = students.map((s) => {
      const rows = committed.filter((v) => v.cvId === cvOf(s));
      return {
        versions: rows.map((v) => v.versionNo),
        ownFile: rows.length === 1 && rows[0].checksum === sha(pdf(s).buffer),
        ownPrefix: rows.every((v) => v.storageKey.startsWith(`cv/${s}/`)),
      };
    });
    const report = {
      accepted: results.length - rejected.length,
      rejected: rejected.length,
      errors: [...new Set(rejected.map((r) => (r.reason as Error).message.replace(/\d+/g, '#')))],
      cvsWithExactlyVersion1: perStudent.filter((p) => p.versions.length === 1 && p.versions[0] === 1).length,
      cvsHoldingOwnFile: perStudent.filter((p) => p.ownFile).length,
      storedUnderOwner: perStudent.filter((p) => p.ownPrefix).length,
      filesStored: stored.length,
      orphanFiles: stored.filter((k) => !committed.some((v) => v.storageKey === k)).length,
      events: events.length,
      eventsMatchingAVersion: events.filter((e) => committed.some((v) => v.id === e.cvVersionId && v.storageKey === e.storageKey)).length,
    };
    console.log('TC-CV-CONCURRENT-001 B (unit) →', JSON.stringify(report));

    expect(report.rejected).toBe(0);
    expect(report.cvsWithExactlyVersion1).toBe(N);
    expect(report.cvsHoldingOwnFile).toBe(N);
    expect(report.storedUnderOwner).toBe(N);
    expect(report.orphanFiles).toBe(0);
    expect(report.events).toBe(N);
    expect(report.eventsMatchingAVersion).toBe(N);
  });

  it('while the 10 run, a student uploading into another student\'s CV is refused (403) and nothing is stored for it', async () => {
    const intruder = service.upload('s01', cvOf('s02'), pdf('s01'));
    const results = await Promise.allSettled([intruder, ...students.map((s) => service.upload(s, cvOf(s), pdf(s)))]);

    expect(results[0].status).toBe('rejected');
    expect(((results[0] as PromiseRejectedResult).reason as { getStatus?: () => number }).getStatus?.()).toBe(403);
    expect(results.slice(1).every((r) => r.status === 'fulfilled')).toBe(true);
    expect(committed.filter((v) => v.cvId === cvOf('s02')).map((v) => v.checksum)).toEqual([sha(pdf('s02').buffer)]);
    expect(stored.length).toBe(N); // ownership is checked before storage.put
  });
});
