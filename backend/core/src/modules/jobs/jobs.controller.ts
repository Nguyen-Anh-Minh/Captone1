import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { JobQuery } from './dto/job-query.dto';
import { JobsService } from './jobs.service';

/** Public job board + student bookmarks. */
@Controller()
export class JobsController {
  constructor(private readonly svc: JobsService) {}

  /** Figma "Trang chủ": job count per field + TOP companies. */
  @Public() @Get('home/summary') home() { return this.svc.homeSummary(); }

  @Public() @Get('jobs') search(@Query() q: JobQuery) { return this.svc.search(q); }
  @Public() @Get('jobs/:id') detail(@Param('id', ParseUUIDPipe) id: string) { return this.svc.detail(id); }

  @Roles(RoleCode.STUDENT) @Get('students/me/bookmarks') saved(@CurrentUser() u: AuthUser) { return this.svc.savedJobs(u.id); }
  @Roles(RoleCode.STUDENT) @Post('jobs/:id/bookmark') @HttpCode(204)
  addBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, true); }
  @Roles(RoleCode.STUDENT) @Delete('jobs/:id/bookmark') @HttpCode(204)
  removeBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, false); }
}
