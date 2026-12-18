import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { CompaniesService } from '../companies/companies.service';
import { Company } from '../companies/entities/company.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ROLE_IDS, User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { ModerateCompanyDto } from './dto/moderate-company.dto';
import { ModerateJobDto } from './dto/moderate-job.dto';
import { ModerateUserDto } from './dto/moderate-user.dto';
import { ModerationRecord } from './entities/moderation-record.entity';

/**
 * Admin decisions on accounts and job postings. Each decision changes the target and writes a
 * ModerationRecord in ONE transaction, so it writes the target tables through the transaction's
 * EntityManager instead of the owning module's service.
 */
@Injectable()
export class ModerationService {
  constructor(
    private readonly ds: DataSource,
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly jobs: JobsService,
    private readonly notifications: NotificationsService,
    private readonly companies: CompaniesService,
    private readonly audit: AuditService,
  ) {}

  /** AD-03: approving an employer also verifies its company; locking revokes sessions. */
  async moderateUser(adminId: string, userId: string, dto: ModerateUserDto) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException();
    const next = dto.action === 'LOCK' ? 'LOCKED' : 'ACTIVE';
    await this.ds.transaction(async (em) => {
      await em.getRepository(User).update(userId, { status: next });
      if (dto.action === 'APPROVE' && user.roleId === ROLE_IDS.BUSINESS) {
        await em.getRepository(Company).update({ ownerUserId: userId }, { verificationStatus: 'VERIFIED', verifiedAt: new Date() });
      }
      await em.getRepository(ModerationRecord).insert({ adminId, targetType: 'USER', targetId: userId, action: dto.action, reason: dto.reason ?? null });
    });
    if (dto.action === 'LOCK') await this.auth.revokeAll(userId);
    await this.notifications.notify({ userId, type: 'ACCOUNT', title: 'Trạng thái tài khoản thay đổi', body: `Tài khoản của bạn hiện ở trạng thái: ${({ ACTIVE: 'đang hoạt động', LOCKED: 'bị khoá', PENDING: 'chờ duyệt' } as Record<string, string>)[next] ?? next}.` });
  }

  /**
   * AD-03.1 "Duyệt công ty". APPROVE verifies the company and activates a PENDING owner account (same effect as
   * approving the account). REJECT keeps the owner PENDING, so it cannot sign in; the reason is recorded.
   */
  async moderateCompany(adminId: string, companyId: string, dto: ModerateCompanyDto) {
    const company = await this.companies.findById(companyId);
    if (!company) throw new NotFoundException();
    if (company.verificationStatus !== 'PENDING') throw new UnprocessableEntityException('Company is not pending verification');
    const approve = dto.action === 'APPROVE';
    await this.ds.transaction(async (em) => {
      await em.getRepository(Company).update(companyId, approve
        ? { verificationStatus: 'VERIFIED', verifiedAt: new Date() }
        : { verificationStatus: 'REJECTED' });
      if (approve) await em.getRepository(User).update({ id: company.ownerUserId, status: 'PENDING' }, { status: 'ACTIVE' });
      await em.getRepository(ModerationRecord).insert({
        adminId, targetType: 'COMPANY', targetId: companyId, action: dto.action, reason: dto.reason ?? null,
      });
      await this.audit.record({
        actorId: adminId, actorRole: 'ADMIN', action: `COMPANY_${dto.action}`, targetType: 'COMPANY', targetId: companyId,
        summary: { from: 'PENDING', to: approve ? 'VERIFIED' : 'REJECTED', reason: dto.reason ?? null },
      }, em);
    });
    await this.notifications.notify({
      userId: company.ownerUserId, type: 'MODERATION',
      title: approve ? 'Doanh nghiệp đã được xác minh' : 'Doanh nghiệp chưa được xác minh',
      body: approve ? `"${company.name}" đã được xác minh. Bạn có thể đăng tin tuyển dụng.` : `"${company.name}" bị từ chối: ${dto.reason}`,
      link: approve ? '/employer/jobs' : '/employer/company',
    });
  }

  /** AD-04 */
  pendingJobs() { return this.jobs.listPending(); }

  async moderateJob(adminId: string, jobId: string, dto: ModerateJobDto) {
    const job = await this.jobs.findWithCompany(jobId);
    if (!job) throw new NotFoundException();
    if (job.status !== 'PENDING') throw new UnprocessableEntityException('Job is not pending moderation');
    const approve = dto.action === 'APPROVE';
    await this.ds.transaction(async (em) => {
      // Decide only the version the admin read, and only once: a second admin or an HR edit in between → 409.
      const where = { id: jobId, status: 'PENDING' as const, ...(dto.contentHash ? { contentHash: dto.contentHash } : {}) };
      const r = await em.getRepository(JobPosting).update(where, approve ? { status: 'PUBLISHED', publishedAt: new Date() } : { status: 'REJECTED' });
      if (!r?.affected) throw new ConflictException('Tin đã được người khác xử lý hoặc doanh nghiệp vừa sửa nội dung. Hãy tải lại hàng chờ.');
      await em.getRepository(ModerationRecord).insert({ adminId, targetType: 'JOB', targetId: jobId, action: dto.action, reason: dto.reason ?? null });
      await this.audit.record({
        actorId: adminId, actorRole: 'ADMIN', action: `JOB_${dto.action}`, targetType: 'JOB', targetId: jobId,
        summary: { from: 'PENDING', to: approve ? 'PUBLISHED' : 'REJECTED', reason: dto.reason ?? null },
      }, em);
      // AI Service extracts skills/embeds the JD; SearchSync indexes it (SYS-03, SYS-06).
      if (approve) await enqueueEvent(em, 'job.published', { jobId, contentHash: job.contentHash });
    });
    // Every active HR account of the company (company_members, 0038); the owner at least.
    const members = await this.companies.memberIds(job.companyId);
    for (const userId of members.length ? members : [job.company.ownerUserId]) {
      await this.notifications.notify({
        userId, type: 'MODERATION',
        title: approve ? 'Tin tuyển dụng đã được duyệt' : 'Tin tuyển dụng bị từ chối',
        body: approve ? `"${job.title}" đã hiển thị công khai cho ứng viên.` : `"${job.title}" bị từ chối. Lý do: ${dto.reason}`,
        link: '/employer/jobs', dedupeKey: `job-moderated:${jobId}:${dto.action}:${userId}`,
      });
    }
  }
}
