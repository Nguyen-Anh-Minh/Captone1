import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { ModerateJobDto } from '../moderation/dto/moderate-job.dto';
import { ModerateUserDto } from '../moderation/dto/moderate-user.dto';
import { ModerationService } from '../moderation/moderation.service';
import { RoleCode } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AdminStatsService } from './admin-stats.service';
import { UserQuery } from './dto/user-query.dto';

@Roles(RoleCode.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly users: UsersService,
    private readonly moderation: ModerationService,
    private readonly reports: AdminStatsService,
  ) {}

  @Get('users') listUsers(@Query() q: UserQuery) { return this.users.search(q); }

  @Patch('users/:id/status')
  moderateUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateUserDto) {
    return this.moderation.moderateUser(u.id, id, dto);
  }

  @Get('jobs/pending') pendingJobs() { return this.moderation.pendingJobs(); }

  @Patch('jobs/:id/moderation')
  moderateJob(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateJobDto) {
    return this.moderation.moderateJob(u.id, id, dto);
  }

  @Get('stats') stats() { return this.reports.stats(); }
  @Get('ai-logs') aiLogs() { return this.reports.aiLogs(); }
}
