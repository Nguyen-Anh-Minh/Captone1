import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { enqueueEvent } from '../../infrastructure/messaging/outbox';
import { AuthService } from '../auth/auth.service';
import { Company } from '../companies/entities/company.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ROLE_IDS, User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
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
  ) {}

  /** AD-03: approving an employer also verifies its company; locking revokes sessions. */
  async moderateUser(adminId: string, userId: string, dto: ModerateUserDto) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException();
    const next = dto.action === 'LOCK' ? 'LOCKED' : 'ACTIVE';
    await this.ds.transaction(async (em) => {
      await em.getRepository(User).update(userId, { status: next });
      if (dto.action === 'APPROVE' && user.roleId === ROLE_IDS.BUSINESS) {
        await em.getRepository(Company).update({ ownerUserId: userId }, { verificationStatus: 'VERIFIED' });
      }
      await em.getRepository(ModerationRecord).insert({ adminId, targetType: 'USER', targetId: userId, action: dto.action, reason: dto.reason ?? null });
    });
    if (dto.action === 'LOCK') await this.auth.revokeAll(userId);
    await this.notifications.notify({ userId, type: 'ACCOUNT', title: 'Account status changed', body: `Your account is now ${next}.` });
  }

  /** AD-04 */
  pendingJobs() { return this.jobs.listPending(); }

  async moderateJob(adminId: string, jobId: string, dto: ModerateJobDto) {
    const job = await this.jobs.findWithCompany(jobId);
    if (!job) throw new NotFoundException();
    if (job.status !== 'PENDING') throw new UnprocessableEntityException('Job is not pending moderation');
    const approve = dto.action === 'APPROVE';
    await this.ds.transaction(async (em) => {
      await em.getRepository(JobPosting).update(jobId, approve ? { status: 'PUBLISHED', publishedAt: new Date() } : { status: 'REJECTED' });
      await em.getRepository(ModerationRecord).insert({ adminId, targetType: 'JOB', targetId: jobId, action: dto.action, reason: dto.reason ?? null });
      // AI Service extracts skills/embeds the JD; SearchSync indexes it (SYS-03, SYS-06).
      if (approve) await enqueueEvent(em, 'job.published', { jobId, contentHash: job.contentHash });
    });
    await this.notifications.notify({
      userId: job.company.ownerUserId, type: 'MODERATION',
      title: approve ? 'Job posting approved' : 'Job posting rejected',
      body: approve ? `"${job.title}" is now public.` : `"${job.title}" was rejected: ${dto.reason}`,
    });
  }
}
