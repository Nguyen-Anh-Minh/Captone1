import {
  ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { CvsService } from '../cvs/cvs.service';
import { CvVersion } from '../cvs/entities/cv.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobsService } from '../jobs/jobs.service';
import { MatchService } from '../match/match.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ApplicationsService } from './applications.service';
import { ApplicationStatusHistory } from './entities/application-status-history.entity';
import { Application } from './entities/application.entity';

const openJob = { id: 'j1', title: 'Intern', status: 'PUBLISHED', expiresAt: null, company: { ownerUserId: 'hr1' } } as unknown as JobPosting;
const applyDto = { jobId: 'j1', cvVersionId: 'v1' };

describe('ApplicationsService', () => {
  let jobs: jest.Mocked<Pick<JobsService, 'findWithCompany' | 'findOwned'>>;
  let cvs: jest.Mocked<Pick<CvsService, 'findVersionWithOwner'>>;
  let match: jest.Mocked<Pick<MatchService, 'latestScore'>>;
  let notifications: jest.Mocked<Pick<NotificationsService, 'notify'>>;
  let apps: { exist: jest.Mock; findOneBy: jest.Mock };
  let txRepo: { save: jest.Mock; create: jest.Mock; insert: jest.Mock; update: jest.Mock };
  let enqueue: jest.SpyInstance;
  let service: ApplicationsService;

  beforeEach(() => {
    jobs = { findWithCompany: jest.fn().mockResolvedValue(openJob), findOwned: jest.fn().mockResolvedValue(openJob) };
    cvs = { findVersionWithOwner: jest.fn().mockResolvedValue({ version: {} as CvVersion, studentId: 's1' }) };
    match = { latestScore: jest.fn().mockResolvedValue(82) };
    notifications = { notify: jest.fn() };
    apps = { exist: jest.fn().mockResolvedValue(false), findOneBy: jest.fn() };
    txRepo = {
      save: jest.fn(async (a) => ({ ...a, id: 'a1' })), create: jest.fn((a) => a),
      insert: jest.fn(), update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const em = { getRepository: () => txRepo } as unknown as EntityManager;
    const ds = { transaction: (fn: (em: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
    service = new ApplicationsService(
      ds,
      jobs as unknown as JobsService,
      cvs as unknown as CvsService,
      match as unknown as MatchService,
      notifications as unknown as NotificationsService,
      apps as unknown as Repository<Application>,
      {} as Repository<ApplicationStatusHistory>,
    );
  });

  afterEach(() => enqueue.mockRestore());

  describe('apply', () => {
    it('rejects a missing job (404) and a job that is not open (422)', async () => {
      jobs.findWithCompany.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...openJob, status: 'CLOSED' } as JobPosting);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rejects a CV version the student does not own (403)', async () => {
      cvs.findVersionWithOwner.mockResolvedValueOnce(null).mockResolvedValueOnce({ version: {} as CvVersion, studentId: 'other' });
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a second application to the same job (409)', async () => {
      apps.exist.mockResolvedValue(true);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates SUBMITTED with the match score snapshot, history and an HR notification', async () => {
      const app = await service.apply('s1', applyDto);
      expect(app).toMatchObject({ id: 'a1', status: 'SUBMITTED', matchScore: 82, coverLetter: null });
      expect(txRepo.insert).toHaveBeenCalledWith({ applicationId: 'a1', fromStatus: null, toStatus: 'SUBMITTED', changedBy: 's1' });
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'hr1', type: 'NEW_APPLICATION' }));
    });
  });

  describe('withdraw', () => {
    it('only the owner, only before INTERVIEW', async () => {
      apps.findOneBy.mockResolvedValueOnce({ id: 'a1', studentId: 'other', status: 'SUBMITTED' })
        .mockResolvedValueOnce({ id: 'a1', studentId: 's1', status: 'INTERVIEW' });
      await expect(service.withdraw('s1', 'a1')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.withdraw('s1', 'a1')).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  describe('changeStatus', () => {
    it('rejects transitions the status machine does not allow', async () => {
      apps.findOneBy.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      await expect(service.changeStatus('hr1', 'a1', { toStatus: 'ACCEPTED' })).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('writes history and enqueues application.status_changed', async () => {
      apps.findOneBy.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      await service.changeStatus('hr1', 'a1', { toStatus: 'UNDER_REVIEW', note: 'ok' });
      expect(jobs.findOwned).toHaveBeenCalledWith('hr1', 'j1');
      expect(txRepo.update).toHaveBeenCalledWith({ id: 'a1', status: 'SUBMITTED' }, { status: 'UNDER_REVIEW' });
      expect(txRepo.insert).toHaveBeenCalledWith(
        { applicationId: 'a1', fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedBy: 'hr1', note: 'ok' });
      expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'application.status_changed',
        { applicationId: 'a1', from: 'SUBMITTED', to: 'UNDER_REVIEW' });
    });

    it('returns 409 when someone else changed the application first', async () => {
      apps.findOneBy.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      txRepo.update.mockResolvedValue({ affected: 0 });
      await expect(service.changeStatus('hr1', 'a1', { toStatus: 'UNDER_REVIEW' })).rejects.toBeInstanceOf(ConflictException);
      expect(enqueue).not.toHaveBeenCalled();
    });
  });
});
