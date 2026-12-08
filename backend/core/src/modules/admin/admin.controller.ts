import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { ModerateCompanyDto } from '../moderation/dto/moderate-company.dto';
import { ModerateJobDto } from '../moderation/dto/moderate-job.dto';
import { ModerateUserDto } from '../moderation/dto/moderate-user.dto';
import { ModerationService } from '../moderation/moderation.service';
import { RoleCode } from '../users/entities/user.entity';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { AuditService } from '../audit/audit.service';
import { AdminStatsService } from './admin-stats.service';
import { AdminCompaniesService } from './admin-companies.service';
import { AdminJobsService } from './admin-jobs.service';
import { AdminUsersService } from './admin-users.service';
import { AdminCompanyListQuery, CompanyNoteDto } from './dto/admin-companies.dto';
import { AdminJobListQuery, JobDecisionDto, JobVersionDto } from './dto/admin-jobs.dto';
import {
  AdminUserListQuery, AuditLogQuery, BulkUsersDto, CreateAdminUserDto, DeleteUserDto, LockUserDto, UpdateAdminUserDto,
} from './dto/admin-users.dto';
import { AiOpsQuery, StatsQuery } from './dto/stats-query.dto';
import { AdminAiOpsService } from './admin-ai-ops.service';
import { AdminAiGovernanceService } from './admin-ai-governance.service';
import { CreateAiModelDto } from './dto/ai-models.dto';

/** Queues declared by the AI Service (backend/ai/app/consumers/handlers.py) and by Core consumers. */
const MONITORED_QUEUES = [
  'ai.cv-uploaded', 'ai.cv-enrich', 'ai.assessment-bank', 'ai.learning-plan', 'ai.cv-purged', 'ai.job-published', 'ai.job-updated',
  'core.cv-parsed', 'core.cv-parsed-prewarm', 'core.assessment-bank-generated', 'core.learning-plan-generated', 'core.ai-job-failed',
  'core.application-status',
];

@Roles(RoleCode.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly users: AdminUsersService,
    private readonly audit: AuditService,
    private readonly adminCompanies: AdminCompaniesService,
    private readonly adminJobs: AdminJobsService,
    private readonly moderation: ModerationService,
    private readonly reports: AdminStatsService,
    private readonly messaging: MessagingService,
    private readonly aiOps: AdminAiOpsService,
    private readonly governance: AdminAiGovernanceService,
  ) {}

  // ---------------------------------------------------------------- users (MASTER PROMPT §22.4)

  /** ?q=&role=&status=PENDING|ACTIVE|LOCKED|DELETED&createdFrom=&createdTo=&sort=&order=&page=&size=10|20|50 */
  @Get('users') listUsers(@Query() q: AdminUserListQuery) { return this.users.list(q); }

  /** Same filters, at most 5 000 rows, CSV-injection safe; the export itself is audited. */
  @Get('users/export') @Header('content-type', 'text/csv; charset=utf-8') @Header('content-disposition', 'attachment; filename="users.csv"')
  exportUsers(@CurrentUser() u: AuthUser, @Query() q: AdminUserListQuery) { return this.users.exportCsv(u, q); }

  @Post('users') createUser(@CurrentUser() u: AuthUser, @Body() dto: CreateAdminUserDto) { return this.users.create(u, dto); }

  /** At most 50 accounts; one result per account. */
  @Post('users/bulk') @HttpCode(200)
  bulkUsers(@CurrentUser() u: AuthUser, @Body() dto: BulkUsersDto) { return this.users.bulk(u, dto.ids, dto.action, dto.reason); }

  @Get('users/:id') userDetail(@Param('id', ParseUUIDPipe) id: string) { return this.users.detail(id); }

  @Patch('users/:id')
  updateUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAdminUserDto) {
    return this.users.update(u, id, dto);
  }

  @Post('users/:id/lock') @HttpCode(200)
  lockUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: LockUserDto) {
    return this.users.lock(u, id, dto.reason.trim());
  }

  @Post('users/:id/unlock') @HttpCode(200)
  unlockUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.users.unlock(u, id); }

  @Post('users/:id/approve') @HttpCode(200)
  approveUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.users.approve(u, id); }

  /** Soft delete (restorable). */
  @Delete('users/:id')
  deleteUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DeleteUserDto) {
    return this.users.softDelete(u, id, dto?.reason);
  }

  @Post('users/:id/restore') @HttpCode(200)
  restoreUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.users.restore(u, id); }

  /** E-mails a one-time "đặt lại mật khẩu" link to the account owner; the Admin never sees or sets the password. */
  @Post('users/:id/password-reset') @HttpCode(200)
  passwordReset(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.users.sendPasswordReset(u, id); }

  /** Kept for the earlier screens: APPROVE / LOCK / UNLOCK now go through the same protected use cases. */
  @Patch('users/:id/status')
  moderateUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateUserDto) {
    if (dto.action === 'APPROVE') return this.users.approve(u, id);
    if (dto.action === 'LOCK') return this.users.lock(u, id, (dto.reason ?? '').trim() || 'Không ghi lý do');
    return this.users.unlock(u, id);
  }

  // ---------------------------------------------------------------- audit (MASTER PROMPT §22.11)

  @Get('audit-logs') auditLogs(@Query() q: AuditLogQuery) {
    return this.audit.search({
      ...q, from: q.from ? new Date(`${q.from}T00:00:00Z`) : undefined,
      to: q.to ? new Date(new Date(`${q.to}T00:00:00Z`).getTime() + 86_400_000) : undefined,
    });
  }

  @Get('audit-logs/actions') auditActions() { return this.audit.actions(); }

  // ---------------------------------------------------------------- companies (MASTER PROMPT §22.5)

  /** ?status=PENDING|INFO_REQUESTED|VERIFIED|REJECTED|SUSPENDED&q=&sort=&page=&size= ; `counts` per status for the tabs. */
  @Get('companies') listCompanies(@Query() q: AdminCompanyListQuery) { return this.adminCompanies.list(q); }

  @Get('companies/:id') companyDetail(@Param('id', ParseUUIDPipe) id: string) { return this.adminCompanies.detail(id); }

  @Post('companies/:id/request-info') @HttpCode(200)
  requestCompanyInfo(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CompanyNoteDto) {
    return this.adminCompanies.requestInfo(u, id, dto.reason.trim());
  }

  @Post('companies/:id/suspend') @HttpCode(200)
  suspendCompany(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CompanyNoteDto) {
    return this.adminCompanies.suspend(u, id, dto.reason.trim());
  }

  @Post('companies/:id/unsuspend') @HttpCode(200)
  unsuspendCompany(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.adminCompanies.unsuspend(u, id); }

  @Patch('companies/:id/verification')
  moderateCompany(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateCompanyDto) {
    return this.moderation.moderateCompany(u.id, id, dto);
  }

  @Get('jobs/pending') pendingJobs() { return this.moderation.pendingJobs(); }

  // ---------------------------------------------------------------- jobs (MASTER PROMPT §22.6)

  /** Every job: ?status=&q=&companyId=&sector=&duplicates=1&sort=&page=&size= ; each row carries content checks. */
  @Get('jobs') listJobs(@Query() q: AdminJobListQuery) { return this.adminJobs.list(q); }

  @Get('jobs/export') @Header('content-type', 'text/csv; charset=utf-8') @Header('content-disposition', 'attachment; filename="jobs.csv"')
  exportJobs(@CurrentUser() u: AuthUser, @Query() q: AdminJobListQuery) { return this.adminJobs.exportCsv(u, q); }

  @Get('jobs/:id') jobDetail(@Param('id', ParseUUIDPipe) id: string) { return this.adminJobs.detail(id); }

  @Post('jobs/:id/approve') @HttpCode(200)
  approveJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobVersionDto) {
    return this.adminJobs.approve(u, id, dto.updatedAt);
  }

  @Post('jobs/:id/reject') @HttpCode(200)
  rejectJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobDecisionDto) {
    return this.adminJobs.reject(u, id, dto.updatedAt, dto.reason.trim());
  }

  @Post('jobs/:id/close') @HttpCode(200)
  closeJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobDecisionDto) {
    return this.adminJobs.close(u, id, dto.updatedAt, dto.reason.trim());
  }

  @Post('jobs/:id/reopen') @HttpCode(200)
  reopenJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobVersionDto) {
    return this.adminJobs.reopen(u, id, dto.updatedAt);
  }

  @Patch('jobs/:id/moderation')
  moderateJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateJobDto) {
    return this.moderation.moderateJob(u.id, id, dto);
  }

  @Get('stats') stats(@Query() q: StatsQuery) { return this.reports.stats(q.days); }
  @Get('ai-logs') aiLogs() { return this.reports.aiLogs(); }

  /** Messages waiting and dead-lettered per queue: a non-zero `dead` means some work failed for good. */
  @Get('queues') queues() { return this.messaging.queueDepths(MONITORED_QUEUES); }

  /** "Vận hành AI": CV pipeline, outbox, background AI jobs, LLM usage, AI Service health, queue depths. */
  @Get('ai-ops')
  async aiOpsOverview(@Query() q: AiOpsQuery) {
    const [overview, queues] = await Promise.all([this.aiOps.overview(q.days), this.messaging.queueDepths(MONITORED_QUEUES)]);
    return { ...overview, queues };
  }

  /** OKF version, weights, confidence per source, relevance rules, ontology version: read-only. */
  @Get('ai-ops/okf-config') okfConfig() { return this.aiOps.okfConfig(); }

  /** Put a FAILED (or stuck UPLOADED) CV version back on the parse queue; audited CV_PARSE_RETRY. */
  @Post('ai-ops/cv-versions/:id/retry') @HttpCode(202)
  retryCvParse(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.aiOps.retryParse(u, id); }

  /** TC-AI-08: approved AI models / prompt versions + models the logs show running (30 days). */
  @Get('ai-ops/models') aiModels() { return this.governance.listModels(); }

  /** Register a provider / model / version / prompt version combination; 409 if it already exists; audited. */
  @Post('ai-ops/models')
  registerAiModel(@CurrentUser() u: AuthUser, @Body() dto: CreateAiModelDto) { return this.governance.createModel(u, dto); }

  @Post('ai-ops/models/:id/retire') @HttpCode(200)
  retireAiModel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.governance.retireModel(u, id); }

  /** TC-JB-11: students' feedback on match scores (counts per rating, latest 20). */
  @Get('ai-ops/match-feedback') matchFeedback(@Query() q: AiOpsQuery) { return this.governance.matchFeedback(q.days); }
}
