import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { JobDto } from './dto/job.dto';
import { JobsService } from './jobs.service';
import { JobDraftDto } from './dto/job-draft.dto';
import { JobDraftsService } from './job-drafts.service';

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

/** The HR's job wizard draft, kept on the server (TC-JB-17): continue it from any browser. */
@Roles(RoleCode.BUSINESS)
@Controller('companies/me/job-draft')
export class JobDraftController {
  constructor(private readonly drafts: JobDraftsService) {}

  /** `{ draft: null }` when there is none (an empty 200 body is not JSON). */
  @Get() async get(@CurrentUser() u: AuthUser) { return { draft: await this.drafts.get(u.id) }; }
  @Put() save(@CurrentUser() u: AuthUser, @Body() dto: JobDraftDto) { return this.drafts.save(u.id, dto.values, dto.step); }
  @Delete() @HttpCode(204) remove(@CurrentUser() u: AuthUser) { return this.drafts.remove(u.id); }
}
