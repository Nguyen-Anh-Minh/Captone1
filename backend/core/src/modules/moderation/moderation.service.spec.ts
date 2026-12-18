import { AuditService } from '../audit/audit.service';
import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { AuthService } from '../auth/auth.service';
import { CompaniesService } from '../companies/companies.service';
import { Company } from '../companies/entities/company.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { ModerationRecord } from './entities/moderation-record.entity';
import { ModerationService } from './moderation.service';

describe('ModerationService', () => {
  let repos: Map<unknown, { update: jest.Mock; insert: jest.Mock }>;
  let auth: jest.Mocked<Pick<AuthService, 'revokeAll'>>;
  let users: jest.Mocked<Pick<UsersService, 'findById'>>;
  let jobs: jest.Mocked<Pick<JobsService, 'findWithCompany' | 'listPending'>>;
  let notifications: jest.Mocked<Pick<NotificationsService, 'notify'>>;
  let companies: jest.Mocked<Pick<CompaniesService, 'findById' | 'memberIds'>>;
  let enqueue: jest.SpyInstance;
  let service: ModerationService;

  const repo = (entity: unknown) => repos.get(entity)!;

  beforeEach(() => {
    repos = new Map([User, Company, JobPosting, ModerationRecord].map((e) => [e, { update: jest.fn().mockResolvedValue({ affected: 1 }), insert: jest.fn() }]));
    const em = { getRepository: (e: unknown) => repo(e) } as unknown as EntityManager;
    const ds = { transaction: (fn: (em: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    auth = { revokeAll: jest.fn() };
    users = { findById: jest.fn() };
    jobs = { findWithCompany: jest.fn(), listPending: jest.fn() };
    notifications = { notify: jest.fn() };
    companies = { findById: jest.fn(), memberIds: jest.fn().mockResolvedValue([]) };
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
    service = new ModerationService(
      ds,
      auth as unknown as AuthService,
      users as unknown as UsersService,
      jobs as unknown as JobsService,
      notifications as unknown as NotificationsService,
      companies as unknown as CompaniesService,
      { record: jest.fn() } as unknown as AuditService,
    );
  });

  afterEach(() => enqueue.mockRestore());

  describe('moderateUser', () => {
    it('404 for an unknown user', async () => {
      users.findById.mockResolvedValue(null);
      await expect(service.moderateUser('admin', 'u1', { action: 'LOCK', reason: 'spam' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('LOCK sets LOCKED, records the decision and revokes all sessions', async () => {
      users.findById.mockResolvedValue({ id: 'u1', roleId: 1 } as User);
      await service.moderateUser('admin', 'u1', { action: 'LOCK', reason: 'spam' });
      expect(repo(User).update).toHaveBeenCalledWith('u1', { status: 'LOCKED' });
      expect(repo(ModerationRecord).insert).toHaveBeenCalledWith(
        { adminId: 'admin', targetType: 'USER', targetId: 'u1', action: 'LOCK', reason: 'spam' });
      expect(auth.revokeAll).toHaveBeenCalledWith('u1');
    });

    it('APPROVE of an employer activates it and verifies its company', async () => {
      users.findById.mockResolvedValue({ id: 'u2', roleId: 2 } as User);
      await service.moderateUser('admin', 'u2', { action: 'APPROVE' });
      expect(repo(User).update).toHaveBeenCalledWith('u2', { status: 'ACTIVE' });
      expect(repo(Company).update).toHaveBeenCalledWith({ ownerUserId: 'u2' }, { verificationStatus: 'VERIFIED', verifiedAt: expect.any(Date) });
      expect(auth.revokeAll).not.toHaveBeenCalled();
    });
  });

  describe('moderateJob', () => {
    const pending = { id: 'j1', title: 'Intern', status: 'PENDING', contentHash: 'h', company: { ownerUserId: 'hr1' } } as unknown as JobPosting;

    it('only PENDING jobs can be moderated (422)', async () => {
      jobs.findWithCompany.mockResolvedValue({ ...pending, status: 'PUBLISHED' } as JobPosting);
      await expect(service.moderateJob('admin', 'j1', { action: 'APPROVE' })).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('APPROVE publishes, records, enqueues job.published and notifies the employer', async () => {
      jobs.findWithCompany.mockResolvedValue(pending);
      await service.moderateJob('admin', 'j1', { action: 'APPROVE' });
      expect(repo(JobPosting).update).toHaveBeenCalledWith({ id: 'j1', status: 'PENDING' }, { status: 'PUBLISHED', publishedAt: expect.any(Date) });
      expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'job.published', { jobId: 'j1', contentHash: 'h' });
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'hr1', title: 'Tin tuyển dụng đã được duyệt' }));
    });

    it('REJECT does not publish an event', async () => {
      jobs.findWithCompany.mockResolvedValue(pending);
      await service.moderateJob('admin', 'j1', { action: 'REJECT', reason: 'missing salary' });
      expect(repo(JobPosting).update).toHaveBeenCalledWith({ id: 'j1', status: 'PENDING' }, { status: 'REJECTED' });
      expect(enqueue).not.toHaveBeenCalled();
    });

    it('decides only the version the admin read; a second decision or an HR edit in between → 409, nothing sent', async () => {
      jobs.findWithCompany.mockResolvedValue(pending);
      repo(JobPosting).update.mockResolvedValueOnce({ affected: 0 });
      await expect(service.moderateJob('admin', 'j1', { action: 'APPROVE', contentHash: 'old' })).rejects.toBeInstanceOf(ConflictException);
      expect(repo(JobPosting).update).toHaveBeenCalledWith({ id: 'j1', status: 'PENDING', contentHash: 'old' }, expect.anything());
      expect(enqueue).not.toHaveBeenCalled();
      expect(notifications.notify).not.toHaveBeenCalled();
    });
  });

  describe('moderateCompany', () => {
    const pendingCompany = { id: 'c1', name: 'Sao Viet', ownerUserId: 'hr1', verificationStatus: 'PENDING' } as Company;

    it('404 for an unknown company, 422 when it is not pending', async () => {
      companies.findById.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...pendingCompany, verificationStatus: 'VERIFIED' } as Company);
      await expect(service.moderateCompany('admin', 'c1', { action: 'APPROVE' })).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.moderateCompany('admin', 'c1', { action: 'APPROVE' })).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('APPROVE verifies the company, activates a PENDING owner, records and notifies', async () => {
      companies.findById.mockResolvedValue(pendingCompany);
      await service.moderateCompany('admin', 'c1', { action: 'APPROVE' });
      expect(repo(Company).update).toHaveBeenCalledWith('c1', { verificationStatus: 'VERIFIED', verifiedAt: expect.any(Date) });
      expect(repo(User).update).toHaveBeenCalledWith({ id: 'hr1', status: 'PENDING' }, { status: 'ACTIVE' });
      expect(repo(ModerationRecord).insert).toHaveBeenCalledWith(
        { adminId: 'admin', targetType: 'COMPANY', targetId: 'c1', action: 'APPROVE', reason: null });
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'hr1', title: 'Doanh nghiệp đã được xác minh' }));
    });

    it('REJECT marks REJECTED and leaves the owner account untouched', async () => {
      companies.findById.mockResolvedValue(pendingCompany);
      await service.moderateCompany('admin', 'c1', { action: 'REJECT', reason: 'fake tax code' });
      expect(repo(Company).update).toHaveBeenCalledWith('c1', { verificationStatus: 'REJECTED' });
      expect(repo(User).update).not.toHaveBeenCalled();
    });
  });
});
