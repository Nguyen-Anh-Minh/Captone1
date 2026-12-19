import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { StorageService } from '../../../infrastructure/storage/storage.service';

/** A file younger than this is never touched: its upload transaction may still be running. */
export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60_000;
const BATCH = 500;

/**
 * Orphan reconciliation (audit item 8). An upload stores the file first, then inserts the cv_versions row; when the
 * transaction fails and the compensating delete also fails, the file stays in the bucket with no row pointing at it.
 * Every night, files under `cv/` older than ORPHAN_MIN_AGE_MS that no cv_versions row references are deleted.
 * Only the CV upload writes under `cv/` (cvs.service), so nothing else can be mistaken for an orphan.
 * CV_ORPHAN_CLEANUP=false turns the job off.
 */
@Injectable()
export class CvOrphanFilesJob {
  private readonly log = new Logger(CvOrphanFilesJob.name);

  constructor(private readonly storage: StorageService, private readonly ds: DataSource) {}

  @Cron('30 20 * * *') // 03:30 Asia/Ho_Chi_Minh, after the retention job
  async nightly() {
    if (process.env.CV_ORPHAN_CLEANUP === 'false') return;
    const runner = this.ds.createQueryRunner();
    try {
      await runner.connect();
      const [{ got }] = await runner.query(`SELECT GET_LOCK('sscip.cv-orphans', 0) AS got`);
      if (Number(got) !== 1) return;
      try {
        const removed = await this.run();
        if (removed) this.log.log(`Orphan reconciliation: deleted ${removed} CV file(s) with no version row`);
      } finally {
        await runner.query(`SELECT RELEASE_LOCK('sscip.cv-orphans')`);
      }
    } catch (e) {
      this.log.warn(`Orphan reconciliation failed, retried tomorrow: ${(e as Error).message}`);
    } finally {
      await runner.release();
    }
  }

  async run(now = new Date()): Promise<number> {
    const cutoff = now.getTime() - ORPHAN_MIN_AGE_MS;
    let removed = 0;
    let batch: string[] = [];
    const flush = async () => {
      if (!batch.length) return;
      const rows: { storageKey: string }[] = await this.ds.query(
        'SELECT storage_key AS storageKey FROM cv_versions WHERE storage_key IN (?)', [batch]);
      const known = new Set(rows.map((r) => r.storageKey));
      for (const key of batch.filter((k) => !known.has(k))) {
        await this.storage.delete(key);
        removed++;
      }
      batch = [];
    };
    for await (const o of this.storage.list('cv/')) {
      if (o.lastModified.getTime() > cutoff) continue;
      batch.push(o.key);
      if (batch.length >= BATCH) await flush();
    }
    await flush();
    return removed;
  }
}
