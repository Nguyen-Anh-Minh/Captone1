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
import { GapAnswersService } from '../profile/gap-answers.service';
import { ProfileService } from '../profile/profile.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { ApplicationsService } from './applications.service';
import { ApplicationStatusHistory } from './entities/application-status-history.entity';
import { Application } from './entities/application.entity';

const openJob = { id: 'j1', title: 'Intern', status: 'PUBLISHED', expiresAt: null, company: { ownerUserId: 'hr1' } } as unknown as JobPosting;
const applyDto = { jobId: 'j1', cvVersionId: 'v1' };

describe('ApplicationsService', () => {
  let jobs: jest.Mocked<Pick<JobsService, 'findWithCompany' | 'findOwned'>>;
  let cvs: jest.Mocked<Pick<CvsService, 'findVersionWithOwner' | 'downloadUrlFor'>>;
  let match: jest.Mocked<Pick<MatchService, 'latestScore'>>;
  let notifications: jest.Mocked<Pick<NotificationsService, 'notify' | 'notifyMany'>>;
  let apps: { exist: jest.Mock; findOneBy: jest.Mock; findOne: jest.Mock };
  let history: { find: jest.Mock };
  let users: jest.Mocked<Pick<UsersService, 'findById'>>;
  let profiles: jest.Mocked<Pick<ProfileService, 'get'>>;
  let txRepo: { save: jest.Mock; create: jest.Mock; insert: jest.Mock; update: jest.Mock };
  let enqueue: jest.SpyInstance;
  let service: ApplicationsService;

  beforeEach(() => {
    jobs = { findWithCompany: jest.fn().mockResolvedValue(openJob), findOwned: jest.fn().mockResolvedValue(openJob) };
    cvs = {
      findVersionWithOwner: jest.fn().mockResolvedValue({ version: {} as CvVersion, studentId: 's1' }),
      downloadUrlFor: jest.fn().mockResolvedValue('https://signed'),
    };
    match = { latestScore: jest.fn().mockResolvedValue(82) };
    notifications = { notify: jest.fn(), notifyMany: jest.fn() };
    apps = { exist: jest.fn().mockResolvedValue(false), findOneBy: jest.fn(), findOne: jest.fn() };
    history = { find: jest.fn().mockResolvedValue([]) };
    users = { findById: jest.fn().mockResolvedValue({ id: 's1', fullName: 'Mai', email: 'mai@x.vn', phone: null } as User) };
    profiles = { get: jest.fn().mockRejectedValue(new NotFoundException()) };
    txRepo = {
      save: jest.fn(async (a) => ({ ...a, id: 'a1' })), create: jest.fn((a) => a),
      insert: jest.fn(), update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const em = { getRepository: () => txRepo } as unknown as EntityManager;
    const ds = {
      transaction: (fn: (em: EntityManager) => unknown) => fn(em),
      query: jest.fn().mockResolvedValue([{ id: 'hr1' }, { id: 'hr2' }]),
    } as unknown as DataSource;
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
    service = new ApplicationsService(
      ds,
      jobs as unknown as JobsService,
      cvs as unknown as CvsService,
      match as unknown as MatchService,
      notifications as unknown as NotificationsService,
      users as unknown as UsersService,
      profiles as unknown as ProfileService,
      apps as unknown as Repository<Application>,
      history as unknown as Repository<ApplicationStatusHistory>,
      { list: jest.fn().mockResolvedValue([{ kind: 'SKILL', item: 'React', answer: 'HAVE', note: 'Đồ án', updatedAt: new Date() }]) } as unknown as GapAnswersService,
    );
  });

  afterEach(() => enqueue.mockRestore());

  describe('fillMissingMatchScores (s49)', () => {
    it('updates only NULL scores of that job, keeps updated_at, skips invalid scores', async () => {
      const ds = (service as unknown as { ds: { query: jest.Mock } }).ds;
      ds.query.mockReset().mockResolvedValueOnce({ affectedRows: 1 }).mockResolvedValueOnce({ affectedRows: 0 });
      const n = await service.fillMissingMatchScores('j1', [
        { applicationId: 'a1', score: 81 }, { applicationId: 'a2', score: 50 }, { applicationId: 'a3', score: 101 }, { applicationId: 'a4', score: 7.5 },
      ]);
      expect(n).toBe(1);
      expect(ds.query).toHaveBeenCalledTimes(2);
      const [sql, params] = ds.query.mock.calls[0];
      expect(sql).toContain('match_score IS NULL');
      expect(sql).toContain('updated_at = updated_at');
      expect(sql).toContain('job_id = ?');
      expect(params).toEqual([81, 'a1', 'j1']);
    });
  });

  describe('apply', () => {
    it('rejects a missing job (404) and a job that is not open (422)', async () => {
      jobs.findWithCompany.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...openJob, status: 'CLOSED' } as JobPosting);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.apply('s1', applyDto)).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rejects a real posting imported from a public dataset (422, apply at the source)', async () => {
      jobs.findWithCompany.mockResolvedValueOnce({ ...openJob, origin: 'DATASET' } as JobPosting);
      await expect(service.apply('s1', applyDto)).rejects.toThrow('nguồn gốc');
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
      // every HR of the company
      expect(notifications.notifyMany).toHaveBeenCalledWith(['hr1', 'hr2'], expect.objectContaining({ type: 'NEW_APPLICATION', dedupeKey: 'new-app:a1' }));
      // and a confirmation to the candidate
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 's1', type: 'APPLICATION_SUBMITTED' }));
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
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      await expect(service.changeStatus('hr1', 'a1', { toStatus: 'ACCEPTED' })).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('writes history and enqueues application.status_changed', async () => {
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      await service.changeStatus('hr1', 'a1', { toStatus: 'UNDER_REVIEW', note: 'ok' });
      expect(jobs.findOwned).toHaveBeenCalledWith('hr1', 'j1');
      expect(txRepo.update).toHaveBeenCalledWith({ id: 'a1', status: 'SUBMITTED' }, { status: 'UNDER_REVIEW' });
      expect(txRepo.insert).toHaveBeenCalledWith(
        { applicationId: 'a1', fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedBy: 'hr1', note: 'ok' });
      expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'application.status_changed',
        { applicationId: 'a1', from: 'SUBMITTED', to: 'UNDER_REVIEW' });
    });

    it('returns 409 when someone else changed the application first', async () => {
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'SUBMITTED' });
      txRepo.update.mockResolvedValue({ affected: 0 });
      await expect(service.changeStatus('hr1', 'a1', { toStatus: 'UNDER_REVIEW' })).rejects.toBeInstanceOf(ConflictException);
      expect(enqueue).not.toHaveBeenCalled();
    });

    it('moving to a final status cancels the upcoming interviews in the same transaction', async () => {
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'INTERVIEW' });
      await service.changeStatus('hr1', 'a1', { toStatus: 'REJECTED' });
      expect(txRepo.update).toHaveBeenCalledWith(
        expect.objectContaining({ applicationId: 'a1' }), { status: 'CANCELLED', cancelReason: 'Application REJECTED' });
    });

    it('a withdrawn application is invisible to HR (404)', async () => {
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', status: 'WITHDRAWN' });
      await expect(service.changeStatus('hr1', 'a1', { toStatus: 'UNDER_REVIEW' })).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('candidateDetail', () => {
    it('returns candidate, signed CV link and the allowed next statuses', async () => {
      apps.findOne.mockResolvedValue({ id: 'a1', jobId: 'j1', studentId: 's1', cvVersionId: 'v1', status: 'UNDER_REVIEW' });
      cvs.findVersionWithOwner.mockResolvedValue({
        version: { id: 'v1', versionNo: 2, parseStatus: 'PARSED', storageKey: 'k', cv: { name: 'CV IT' } } as unknown as CvVersion,
        studentId: 's1',
      });
      const d = await service.candidateDetail('hr1', 'a1');
      expect(jobs.findOwned).toHaveBeenCalledWith('hr1', 'j1');
      expect(d.candidate).toEqual({ id: 's1', fullName: 'Mai', email: 'mai@x.vn', phone: null });
      expect(d.profile).toBeNull();
      expect(d.cv).toMatchObject({ versionId: 'v1', name: 'CV IT', downloadUrl: 'https://signed' });
      expect(d.allowedTransitions).toEqual(['INTERVIEW', 'ACCEPTED', 'REJECTED']);
      expect(d.gapAnswers).toEqual([expect.objectContaining({ item: 'React', answer: 'HAVE' })]);
      expect(cvs.downloadUrlFor).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }), { userId: 'hr1', role: 'BUSINESS' }, 'APPLICATION_REVIEW', 'a1');
    });
  });
});
