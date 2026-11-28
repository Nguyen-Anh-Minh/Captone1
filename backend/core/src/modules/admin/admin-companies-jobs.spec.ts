import { ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoleCode } from '../users/entities/user.entity';
import { AdminCompaniesService } from './admin-companies.service';
import { AdminJobsService, qualityFlags } from './admin-jobs.service';

const actor = { id: 'a1', role: RoleCode.ADMIN };

/** In-memory companies / jobs / audit rows; only the statements these services issue. */
function db() {
  const company = { id: 'c1', name: 'ACME', ownerId: 'o1', verificationStatus: 'VERIFIED', suspendedAt: null as Date | null };
  const jobs = [
    { id: 'j1', status: 'PUBLISHED', expiresAt: null as Date | null, contentHash: 'h1', updatedAt: new Date('2026-11-01T00:00:00Z') },
    { id: 'j2', status: 'PENDING', expiresAt: null as Date | null, contentHash: 'h2', updatedAt: new Date('2026-11-01T00:00:00Z') },
    { id: 'j3', status: 'CLOSED', expiresAt: null as Date | null, contentHash: 'h3', updatedAt: new Date('2026-11-01T00:00:00Z') },
  ];
  const audit: { action: string; targetId: string; summary: unknown }[] = [];
  const query = jest.fn(async (sql: string, p: unknown[] = []) => {
    const s = sql.replace(/\s+/g, ' ');
    if (s.includes('FROM companies WHERE id = ? FOR UPDATE')) return [{ ...company }];
    if (s.includes("FROM job_postings WHERE company_id = ? AND status IN ('PUBLISHED','PENDING')")) {
      return jobs.filter((j) => ['PUBLISHED', 'PENDING'].includes(j.status)).map((j) => ({ id: j.id, status: j.status }));
    }
    if (s.startsWith("UPDATE job_postings SET status = 'CLOSED' WHERE id IN")) { jobs.filter((j) => p.includes(j.id)).forEach((j) => { j.status = 'CLOSED'; }); return {}; }
    if (s.startsWith('UPDATE companies SET suspended_at = UTC_TIMESTAMP(3)')) { company.suspendedAt = new Date(); return {}; }
    if (s.startsWith('UPDATE companies SET suspended_at = NULL')) { company.suspendedAt = null; return {}; }
    if (s.includes("action = 'COMPANY_SUSPEND'")) {
      const last = [...audit].reverse().find((a) => a.action === 'COMPANY_SUSPEND');
      return last ? [{ summary: JSON.stringify(last.summary) }] : [];
    }
    if (s.includes('FROM job_postings WHERE id = ? AND company_id = ? FOR UPDATE')) {
      const j = jobs.find((x) => x.id === p[0]); return j ? [{ ...j }] : [];
    }
    if (s.startsWith('UPDATE job_postings SET status = ? WHERE id = ?')) { jobs.find((j) => j.id === p[1])!.status = p[0] as string; return {}; }
    return [];
  });
  const em = { query, getRepository: () => ({ insert: jest.fn() }) } as unknown as EntityManager;
  const ds = { query, transaction: (fn: (e: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
  const auditSvc = { record: jest.fn(async (e: { action: string; targetId: string; summary: unknown }) => { audit.push(e); }),
    search: jest.fn().mockResolvedValue({ items: [], total: 0 }) } as unknown as AuditService;
  return { company, jobs, audit, ds, auditSvc };
}

describe('AdminCompaniesService suspend / unsuspend', () => {
  let enqueue: jest.SpyInstance;
  beforeEach(() => { enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined); });
  afterEach(() => enqueue.mockRestore());

  it('closes the open and pending jobs, remembers their status, and lifting the suspension restores exactly those', async () => {
    const d = db();
    const svc = new AdminCompaniesService(d.ds, d.auditSvc, { notify: jest.fn() } as unknown as NotificationsService);
    jest.spyOn(svc, 'detail').mockResolvedValue({} as never);
    await svc.suspend(actor, 'c1', 'Vi phạm');
    expect(d.jobs.map((j) => j.status)).toEqual(['CLOSED', 'CLOSED', 'CLOSED']);
    expect(d.audit[0]).toEqual(expect.objectContaining({
      action: 'COMPANY_SUSPEND', summary: { reason: 'Vi phạm', closedJobs: [{ id: 'j1', status: 'PUBLISHED' }, { id: 'j2', status: 'PENDING' }] },
    }));
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'job.closed', { jobId: 'j1' });
    await svc.unsuspend(actor, 'c1');
    // j3 was closed before the suspension: it stays closed.
    expect(d.jobs.map((j) => j.status)).toEqual(['PUBLISHED', 'PENDING', 'CLOSED']);
    expect(d.company.suspendedAt).toBeNull();
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'job.published', { jobId: 'j1', contentHash: 'h1' });
  });

  it('refuses suspending twice and lifting a suspension that does not exist', async () => {
    const d = db();
    const svc = new AdminCompaniesService(d.ds, d.auditSvc, { notify: jest.fn() } as unknown as NotificationsService);
    await expect(svc.unsuspend(actor, 'c1')).rejects.toBeInstanceOf(ConflictException);
    d.company.suspendedAt = new Date();
    await expect(svc.suspend(actor, 'c1', 'x')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('AdminJobsService', () => {
  it('quality flags', () => {
    const base = { skills: 3, salaryMin: 10, salaryMax: 20, descriptionLength: 500, requirementsLength: 100, expiresAt: '2099-01-01T00:00:00Z', status: 'PUBLISHED', duplicates: 0 };
    expect(qualityFlags(base)).toEqual([]);
    expect(qualityFlags({ ...base, skills: 0, salaryMin: null, salaryMax: null, descriptionLength: 10, requirementsLength: 5, expiresAt: null, duplicates: 1 }))
      .toEqual(['NO_SKILLS', 'NO_SALARY', 'SHORT_DESCRIPTION', 'SHORT_REQUIREMENTS', 'NO_DEADLINE', 'DUPLICATE']);
    expect(qualityFlags({ ...base, expiresAt: '2020-01-01T00:00:00Z' })).toEqual(['EXPIRED_OPEN']);
  });

  it('refuses to act on a job HR changed after the Admin opened it (409)', async () => {
    const query = jest.fn().mockResolvedValue([{ updatedAt: new Date('2026-11-02T00:00:00Z') }]);
    const moderation = { moderateJob: jest.fn() };
    const svc = new AdminJobsService({ query } as unknown as DataSource, {} as AuditService,
      moderation as unknown as ModerationService, {} as NotificationsService);
    await expect(svc.approve(actor, 'j1', '2026-11-01T00:00:00.000Z')).rejects.toThrow('vừa được nhà tuyển dụng cập nhật');
    expect(moderation.moderateJob).not.toHaveBeenCalled();
  });

  it('does not reopen a job HR closed themselves', async () => {
    const seen = '2026-11-01T00:00:00.000Z';
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('FOR UPDATE')) return [{ status: 'CLOSED', updatedAt: new Date(seen), expiresAt: null, contentHash: 'h', suspendedAt: null }];
      if (sql.includes("action IN ('JOB_CLOSE','JOB_REOPEN')")) return [];
      return [];
    });
    const em = { query } as unknown as EntityManager;
    const svc = new AdminJobsService({ query, transaction: (fn: (e: EntityManager) => unknown) => fn(em) } as unknown as DataSource,
      { record: jest.fn() } as unknown as AuditService, {} as ModerationService, {} as NotificationsService);
    await expect(svc.reopen(actor, 'j1', seen)).rejects.toThrow('tự đóng');
  });
});
