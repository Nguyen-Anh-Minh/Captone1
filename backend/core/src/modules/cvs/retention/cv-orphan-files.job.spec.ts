import { DataSource } from 'typeorm';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { CvOrphanFilesJob, ORPHAN_MIN_AGE_MS } from './cv-orphan-files.job';

describe('CvOrphanFilesJob (audit item 8)', () => {
  const now = new Date('2026-12-19T00:00:00Z');
  const old = new Date(now.getTime() - ORPHAN_MIN_AGE_MS - 1);
  const fresh = new Date(now.getTime() - 60_000);

  it('deletes old files that no cv_versions row references, and nothing else', async () => {
    const files = [
      { key: 'cv/s1/kept', lastModified: old },
      { key: 'cv/s1/orphan', lastModified: old },
      { key: 'cv/s2/uploading-now', lastModified: fresh },
    ];
    const storage = {
      list: async function* () { yield* files; },
      delete: jest.fn(),
    } as unknown as StorageService & { delete: jest.Mock };
    const ds = { query: jest.fn().mockResolvedValue([{ storageKey: 'cv/s1/kept' }]) } as unknown as DataSource & { query: jest.Mock };
    const removed = await new CvOrphanFilesJob(storage, ds).run(now);
    expect(removed).toBe(1);
    expect(storage.delete).toHaveBeenCalledWith('cv/s1/orphan');
    expect(storage.delete).toHaveBeenCalledTimes(1);
    expect(ds.query.mock.calls[0][1]).toEqual([['cv/s1/kept', 'cv/s1/orphan']]); // the fresh file is never even looked up
  });
});
