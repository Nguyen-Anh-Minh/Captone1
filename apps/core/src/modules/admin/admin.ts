import {
  Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min, ValidateIf } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { enqueueEvent } from '../../common/outbox';
import { Company, JobPosting, ModerationRecord, ROLE_IDS, RoleCode, User } from '../../entities';
import { AuthService } from '../auth/auth.service';
import { NotificationsModule, NotificationsService } from '../notifications/notifications';

export class UserQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['STUDENT', 'BUSINESS', 'ADMIN']) role?: RoleCode;
  @IsOptional() @IsIn(['PENDING', 'ACTIVE', 'LOCKED']) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
}
export class UserActionDto {
  @IsIn(['APPROVE', 'LOCK', 'UNLOCK']) action: 'APPROVE' | 'LOCK' | 'UNLOCK';
  @ValidateIf((o) => o.action === 'LOCK') @IsString() @MaxLength(500) reason?: string;
}
export class ModerateJobDto {
  @IsIn(['APPROVE', 'REJECT']) action: 'APPROVE' | 'REJECT';
  @ValidateIf((o) => o.action === 'REJECT') @IsString() @MaxLength(500) reason?: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly ds: DataSource,
    private readonly auth: AuthService,
    private readonly notifications: NotificationsService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(JobPosting) private readonly jobs: Repository<JobPosting>,
  ) {}

  /** AD-02 */
  async listUsers(q: UserQuery) {
    const qb = this.users.createQueryBuilder('u');
    if (q.q) qb.andWhere('(u.email ILIKE :q OR u.full_name ILIKE :q)', { q: `%${q.q}%` });
    if (q.role) qb.andWhere('u.role_id = :r', { r: ROLE_IDS[q.role] });
    if (q.status) qb.andWhere('u.status = :s', { s: q.status });
    const [items, total] = await qb.orderBy('u.created_at', 'DESC').skip((q.page - 1) * 20).take(20).getManyAndCount();
    return { items, total };
  }

  /** AD-03: every change is recorded; locking revokes sessions. */
  async userAction(adminId: string, userId: string, dto: UserActionDto) {
    const user = await this.users.findOneBy({ id: userId });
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
  pendingJobs() {
    return this.jobs.find({ where: { status: 'PENDING' }, relations: { company: true, skills: { skill: true } }, order: { createdAt: 'ASC' } });
  }

  async moderateJob(adminId: string, jobId: string, dto: ModerateJobDto) {
    const job = await this.jobs.findOne({ where: { id: jobId }, relations: { company: true } });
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

  /** AD-05 */
  async stats() {
    const [row] = await this.ds.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role_id = 1)::int AS students,
        (SELECT COUNT(*) FROM users WHERE role_id = 2)::int AS businesses,
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PUBLISHED')::int AS "publishedJobs",
        (SELECT COUNT(*) FROM job_postings WHERE status = 'PENDING')::int AS "pendingJobs",
        (SELECT COUNT(*) FROM applications)::int AS applications,
        (SELECT COUNT(*) FROM cv_versions)::int AS "cvUploads"`);
    return row;
  }

  /** AD-06: AI calls, cache hits and failures (no CV content is logged). */
  aiLogs() {
    return this.ds.query(`
      SELECT request_type AS "type", COUNT(*)::int AS total,
             SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END)::int AS "cacheHits",
             SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END)::int AS failed,
             ROUND(AVG(latency_ms))::int AS "avgLatencyMs"
        FROM ai_activity_logs WHERE created_at > now() - interval '7 days'
       GROUP BY request_type ORDER BY total DESC`);
  }
}

@Roles(RoleCode.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly svc: AdminService) {}
  @Get('users') users(@Query() q: UserQuery) { return this.svc.listUsers(q); }
  @Patch('users/:id/status')
  userAction(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UserActionDto) { return this.svc.userAction(u.id, id, dto); }
  @Get('jobs/pending') pending() { return this.svc.pendingJobs(); }
  @Patch('jobs/:id/moderation')
  moderate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateJobDto) { return this.svc.moderateJob(u.id, id, dto); }
  @Get('stats') stats() { return this.svc.stats(); }
  @Get('ai-logs') aiLogs() { return this.svc.aiLogs(); }
}

@Module({
  imports: [NotificationsModule, TypeOrmModule.forFeature([User, JobPosting, Company, ModerationRecord])],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
