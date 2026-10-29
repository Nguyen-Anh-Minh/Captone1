import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { JobDto } from './dto/job.dto';
import { JobsService } from './jobs.service';

/** Job postings of the employer's own company. */
@Roles(RoleCode.BUSINESS)
@Controller('companies/me/jobs')
export class EmployerJobsController {
  constructor(private readonly svc: JobsService) {}

  @Get() list(@CurrentUser() u: AuthUser) { return this.svc.myJobs(u.id); }
  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: JobDto) { return this.svc.create(u.id, dto); }

  @Put(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JobDto) { return this.svc.update(u.id, id, dto); }

  @Post(':id/close') @HttpCode(204)
  close(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.close(u.id, id); }
}
