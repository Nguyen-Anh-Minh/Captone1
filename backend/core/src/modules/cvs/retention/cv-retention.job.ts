import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { ApplicationsService } from '../../applications/applications.service';
import { CvsService } from '../cvs.service';

const DAY_MS = 24 * 60 * 60_000;
/** Days a deleted CV's file is kept (CV_PIPELINE_PLAN D4, BUSINESS_RULES §2); 0 turns the job off. */
export const retentionDays = () => {
  const n = Number(process.env.CV_RETENTION_DAYS ?? 90);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

/**
 * Retention (S6, Law 91/2025/QH15): every night, the files of CVs deleted more than N days ago are deleted, unless
 * an application still uses that version (not final, or changed within N days). Version rows stay for history.
 */
@Injectable()
export class CvRetentionJob {
  private readonly log = new Logger(CvRetentionJob.name);

  constructor(private readonly cvs: CvsService, private readonly applications: ApplicationsService, private readonly ds: DataSource) {}

  @Cron('0 20 * * *') // 03:00 Asia/Ho_Chi_Minh (20:00 UTC)
  async nightly() {
    // One Core instance runs the job: MySQL named lock on a dedicated connection, released at the end.
    const runner = this.ds.createQueryRunner();
    try {
      await runner.connect();
      const [{ got }] = await runner.query(`SELECT GET_LOCK('sscip.cv-retention', 0) AS got`);
      if (Number(got) !== 1) return;
      try {
        const purged = await this.run();
        if (purged) this.log.log(`Retention: deleted the files of ${purged} expired CV version(s)`);
      } finally {
        await runner.query(`SELECT RELEASE_LOCK('sscip.cv-retention')`);
      }
    } catch (e) {
      this.log.warn(`Retention run failed, retried tomorrow: ${(e as Error).message}`);
    } finally {
      await runner.release();
    }
  }

  async run(now = new Date()): Promise<number> {
    const days = retentionDays();
    if (!days) return 0;
    const before = new Date(now.getTime() - days * DAY_MS);
    const candidates = await this.cvs.expiredVersions(before);
    const needed = await this.applications.cvVersionsStillNeeded(candidates.map((v) => v.id), before);
    let purged = 0;
    for (const version of candidates.filter((v) => !needed.has(v.id))) {
      await this.cvs.purgeVersion(version);
      purged++;
    }
    return purged;
  }
}
