import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { ApplicationsService } from './applications.service';
import { parsePeriod } from './domain/hr-dashboard';
import { DashboardQuery, HrApplicationQuery } from './dto/hr-application-query.dto';
import { EmployerDashboardService } from './employer-dashboard.service';
import { ApplyDto } from './dto/apply.dto';
import { CandidateQuery } from './dto/candidate-query.dto';
import { ChangeStatusDto } from './dto/change-status.dto';

@Controller()
export class ApplicationsController {
  constructor(private readonly svc: ApplicationsService, private readonly hr: EmployerDashboardService) {}

  @Roles(RoleCode.STUDENT) @Post('applications') apply(@CurrentUser() u: AuthUser, @Body() dto: ApplyDto) { return this.svc.apply(u.id, dto); }
  @Roles(RoleCode.STUDENT) @Get('applications/me') mine(@CurrentUser() u: AuthUser) { return this.svc.mine(u.id); }
  @Roles(RoleCode.STUDENT) @Post('applications/:id/withdraw') @HttpCode(204)
  withdraw(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.withdraw(u.id, id); }

  @Roles(RoleCode.BUSINESS) @Get('companies/me/jobs/:jobId/applications')
  candidates(@CurrentUser() u: AuthUser, @Param('jobId', ParseUUIDPipe) jobId: string, @Query() q: CandidateQuery) {
    return this.svc.candidates(u.id, jobId, q);
  }

  /** HR dashboard: KPIs, funnel, applications per day, recent jobs, top candidates, interviews, activity. */
  @Roles(RoleCode.BUSINESS) @Get('companies/me/dashboard')
  dashboard(@CurrentUser() u: AuthUser, @Query() q: DashboardQuery) { return this.hr.dashboard(u.id, parsePeriod(q.days)); }

  /** Every applicant of the company's jobs (ATS board / table), filters and paging. */
  @Roles(RoleCode.BUSINESS) @Get('companies/me/applications')
  hrApplications(@CurrentUser() u: AuthUser, @Query() q: HrApplicationQuery) { return this.hr.applications(u.id, q); }

  @Roles(RoleCode.BUSINESS) @Get('companies/me/applications/:id')
  candidate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.candidateDetail(u.id, id); }

  @Roles(RoleCode.BUSINESS) @Patch('applications/:id/status')
  changeStatus(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStatusDto) {
    return this.svc.changeStatus(u.id, id, dto);
  }
}
