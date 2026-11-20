import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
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

  constructor(private readonly cvs: CvsService, private readonly applications: ApplicationsService) {}

  @Cron('0 20 * * *') // 03:00 Asia/Ho_Chi_Minh (20:00 UTC)
  async nightly() {
    try {
      const purged = await this.run();
      if (purged) this.log.log(`Retention: deleted the files of ${purged} expired CV version(s)`);
    } catch (e) {
      this.log.warn(`Retention run failed, retried tomorrow: ${(e as Error).message}`);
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
