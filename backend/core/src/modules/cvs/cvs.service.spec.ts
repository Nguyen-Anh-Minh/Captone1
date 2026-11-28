import {
  ForbiddenException, HttpException, NotFoundException, PayloadTooLargeException, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { ProfileService } from '../profile/profile.service';
import { CvsService } from './cvs.service';
import { MAX_CV_BYTES } from './domain/cv-file-policy';
import { CvAccessLog } from './entities/cv-access-log.entity';
import { Cv, CvVersion } from './entities/cv.entity';

const pdf = (size = 1000) =>
  ({ mimetype: 'application/pdf', size, buffer: Buffer.from('%PDF-1.7 test') }) as Express.Multer.File;

describe('CvsService.upload', () => {
  let profiles: jest.Mocked<Pick<ProfileService, 'hasAiConsent' | 'giveAiConsent'>>;
  let cvs: jest.Mocked<Pick<Repository<Cv>, 'findOneBy'>>;
  let storage: jest.Mocked<Pick<StorageService, 'put' | 'delete'>>;
  let versionRepo: { createQueryBuilder: jest.Mock; create: jest.Mock; save: jest.Mock };
  let enqueue: jest.SpyInstance;
  let service: CvsService;

  beforeEach(() => {
    profiles = { hasAiConsent: jest.fn().mockResolvedValue(true), giveAiConsent: jest.fn() };
    cvs = { findOneBy: jest.fn().mockResolvedValue({ id: 'cv1', studentId: 's1' } as Cv) };
    storage = { put: jest.fn(), delete: jest.fn() };
    const qb = { select: jest.fn().mockReturnThis(), where: jest.fn().mockReturnThis(), getRawOne: jest.fn().mockResolvedValue({ max: '2' }) };
    versionRepo = {
      createQueryBuilder: jest.fn(() => qb),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ ...v, id: 'v3' })),
    };
    const em = { getRepository: () => versionRepo, query: jest.fn() } as unknown as EntityManager;
    const ds = { transaction: (fn: (em: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
    service = new CvsService(
      ds,
      storage as unknown as StorageService,
      profiles as unknown as ProfileService,
      cvs as unknown as Repository<Cv>,
      {} as Repository<CvVersion>,
      { insert: jest.fn() } as unknown as Repository<CvAccessLog>,
      {} as AiClient,
    );
  });

  afterEach(() => enqueue.mockRestore());

  it('requires AI consent first (428)', async () => {
    profiles.hasAiConsent.mockResolvedValue(false);
    const err = await service.upload('s1', 'cv1', pdf()).catch((e: HttpException) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(428);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('enforces ownership (404 / 403)', async () => {
    cvs.findOneBy.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'cv1', studentId: 'other' } as Cv);
    await expect(service.upload('s1', 'cv1', pdf())).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.upload('s1', 'cv1', pdf())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('maps file problems to 413 and 415', async () => {
    await expect(service.upload('s1', 'cv1', pdf(MAX_CV_BYTES + 1))).rejects.toBeInstanceOf(PayloadTooLargeException);
    const fake = { ...pdf(), buffer: Buffer.from('not a pdf') } as Express.Multer.File;
    await expect(service.upload('s1', 'cv1', fake)).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('stores under a generated key, creates the next version and enqueues cv.uploaded', async () => {
    const out = await service.upload('s1', 'cv1', pdf());
    const key = storage.put.mock.calls[0][0];
    expect(key).toMatch(/^cv\/s1\/[0-9a-f-]{36}$/);
    expect(out).toEqual({ versionId: 'v3', versionNo: 3, parseStatus: 'UPLOADED' });
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'cv.uploaded',
      { cvVersionId: 'v3', storageKey: key, mimeType: 'application/pdf' });
  });

  it('removes the stored file when the version cannot be saved, and still fails', async () => {
    versionRepo.save.mockRejectedValueOnce(new Error('db down'));
    await expect(service.upload('s1', 'cv1', pdf())).rejects.toThrow('db down');
    expect(storage.delete).toHaveBeenCalledWith(storage.put.mock.calls[0][0]);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('accepts a PNG photo of a CV (OCR, ADR-0007): it is not checked as a Word file', async () => {
    const png = { ...pdf(), originalname: 'cv.png', mimetype: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]) } as Express.Multer.File;
    await service.upload('s1', 'cv1', png);
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'cv.uploaded', expect.objectContaining({ mimeType: 'image/png' }));
  });
});

describe('CvsService reads never expose the storage key', () => {
  const version = { id: 'v1', cvId: 'cv1', versionNo: 1, storageKey: 'cv/s1/secret', parseStatus: 'PARSED' } as CvVersion;
  let signedUrl: jest.Mock;
  let accessLogs: { insert: jest.Mock };
  let service: CvsService;

  beforeEach(() => {
    signedUrl = jest.fn().mockResolvedValue('https://signed.example/5min');
    accessLogs = { insert: jest.fn() };
    const cvs = {
      find: jest.fn().mockResolvedValue([{ id: 'cv1', studentId: 's1', versions: [version] }]),
      findOneBy: jest.fn().mockResolvedValue({ id: 'cv1', studentId: 's1' }),
    };
    service = new CvsService(
      {} as DataSource,
      { signedUrl } as unknown as StorageService,
      {} as ProfileService,
      cvs as unknown as Repository<Cv>,
      { findOneBy: jest.fn().mockResolvedValue(version) } as unknown as Repository<CvVersion>,
      accessLogs as unknown as Repository<CvAccessLog>,
      {} as AiClient,
    );
  });

  it('list', async () => {
    const [cv] = await service.list('s1');
    expect(cv.versions[0]).not.toHaveProperty('storageKey');
    expect(cv.versions[0].id).toBe('v1');
  });

  it('version returns a 5-minute signed URL instead', async () => {
    const out = await service.version('s1', 'cv1', 'v1');
    expect(out).not.toHaveProperty('storageKey');
    expect(out.downloadUrl).toBe('https://signed.example/5min');
    expect(accessLogs.insert).toHaveBeenCalledWith(expect.objectContaining({
      cvVersionId: 'v1', actorUserId: 's1', actorRole: 'STUDENT', purpose: 'OWNER_DOWNLOAD',
    }));
    expect(signedUrl).toHaveBeenCalledWith('cv/s1/secret');
  });
});
