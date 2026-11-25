import { DataSource } from 'typeorm';
import { ApplicationsService } from '../../applications/applications.service';
import { CvsService } from '../cvs.service';
import { CvVersion } from '../entities/cv.entity';
import { CvRetentionJob } from './cv-retention.job';

describe('CvRetentionJob', () => {
  const now = new Date('2026-11-20T00:00:00Z');
  let cvs: { expiredVersions: jest.Mock; purgeVersion: jest.Mock };
  let applications: { cvVersionsStillNeeded: jest.Mock };
  let job: CvRetentionJob;

  beforeEach(() => {
    cvs = { expiredVersions: jest.fn().mockResolvedValue([{ id: 'v1' }, { id: 'v2' }] as CvVersion[]), purgeVersion: jest.fn() };
    applications = { cvVersionsStillNeeded: jest.fn().mockResolvedValue(new Set(['v2'])) };
    job = new CvRetentionJob(cvs as unknown as CvsService, applications as unknown as ApplicationsService, {} as DataSource);
  });

  afterEach(() => { delete process.env.CV_RETENTION_DAYS; });

  it('deletes expired files except those an application still needs', async () => {
    expect(await job.run(now)).toBe(1);
    expect(cvs.expiredVersions).toHaveBeenCalledWith(new Date('2026-08-22T00:00:00Z')); // 90 days earlier
    expect(cvs.purgeVersion).toHaveBeenCalledTimes(1);
    expect(cvs.purgeVersion).toHaveBeenCalledWith({ id: 'v1' });
  });

  it('is off with CV_RETENTION_DAYS=0', async () => {
    process.env.CV_RETENTION_DAYS = '0';
    expect(await job.run(now)).toBe(0);
    expect(cvs.expiredVersions).not.toHaveBeenCalled();
  });
});
