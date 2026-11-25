import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { CompaniesService } from '../companies/companies.service';
import { CompanyQuery } from '../companies/dto/company-query.dto';
import { ModerateCompanyDto } from '../moderation/dto/moderate-company.dto';
import { ModerateJobDto } from '../moderation/dto/moderate-job.dto';
import { ModerateUserDto } from '../moderation/dto/moderate-user.dto';
import { ModerationService } from '../moderation/moderation.service';
import { RoleCode } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';
import { AdminStatsService } from './admin-stats.service';
import { StatsQuery } from './dto/stats-query.dto';
import { UserQuery } from './dto/user-query.dto';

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
    private readonly users: UsersService,
    private readonly moderation: ModerationService,
    private readonly reports: AdminStatsService,
    private readonly companies: CompaniesService,
    private readonly messaging: MessagingService,
  ) {}

  @Get('users') listUsers(@Query() q: UserQuery) { return this.users.search(q); }

  @Patch('users/:id/status')
  moderateUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateUserDto) {
    return this.moderation.moderateUser(u.id, id, dto);
  }

  /** AD-03.1 "Duyệt công ty": ?status=PENDING&q=&page=&size= */
  @Get('companies') listCompanies(@Query() q: CompanyQuery) { return this.companies.search(q); }

  @Patch('companies/:id/verification')
  moderateCompany(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateCompanyDto) {
    return this.moderation.moderateCompany(u.id, id, dto);
  }

  @Get('jobs/pending') pendingJobs() { return this.moderation.pendingJobs(); }

  @Patch('jobs/:id/moderation')
  moderateJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateJobDto) {
    return this.moderation.moderateJob(u.id, id, dto);
  }

  @Get('stats') stats(@Query() q: StatsQuery) { return this.reports.stats(q.days); }
  @Get('ai-logs') aiLogs() { return this.reports.aiLogs(); }

  /** Messages waiting and dead-lettered per queue: a non-zero `dead` means some work failed for good. */
  @Get('queues') queues() { return this.messaging.queueDepths(MONITORED_QUEUES); }
}
