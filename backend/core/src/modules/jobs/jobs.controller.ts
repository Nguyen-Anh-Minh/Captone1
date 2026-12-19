import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { JobQuery } from './dto/job-query.dto';
import { JobsService } from './jobs.service';
import { SearchSuggestService } from './search-suggest.service';

/** Company fields a public job page may show; owner, moderation notes and suspension reason stay internal. */
const PUBLIC_COMPANY = ['id', 'name', 'industry', 'sizeRange', 'location', 'website', 'description', 'logoUrl', 'verificationStatus'] as const;
export function publicJob<T extends { company?: object | null }>(job: T): T {
  if (!job.company) return job;
  const c = job.company as Record<string, unknown>;
  return { ...job, company: Object.fromEntries(PUBLIC_COMPANY.filter((k) => k in c).map((k) => [k, c[k]])) };
}

/** Public job board + student bookmarks. */
@Controller()
export class JobsController {
  constructor(private readonly svc: JobsService, private readonly suggestions: SearchSuggestService) {}

  /** Suggestions under the search box while typing (skills + related, jobs, companies, career roles). */
  @Public() @Get('search/suggest') suggest(@Query('q') q?: string) { return this.suggestions.suggest(q); }
  /** Search box focused before typing: popular keywords and the newest open postings. */
  @Public() @Get('search/discover') discover() { return this.suggestions.discover(); }

  /** Figma "Trang chủ": job count per field + TOP companies. */
  @Public() @Get('home/summary') home() { return this.svc.homeSummary(); }

  @Public() @Get('jobs') async search(@Query() q: JobQuery) {
    const page = await this.svc.search(q);
    return { ...page, items: page.items.map(publicJob) };
  }
  @Public() @Get('jobs/:id') async detail(@Param('id', ParseUUIDPipe) id: string) { return publicJob(await this.svc.detail(id)); }

  @Roles(RoleCode.STUDENT) @Get('students/me/bookmarks') async saved(@CurrentUser() u: AuthUser) {
    return (await this.svc.savedJobs(u.id)).map(publicJob);
  }
  @Roles(RoleCode.STUDENT) @Post('jobs/:id/bookmark') @HttpCode(204)
  addBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, true); }
  @Roles(RoleCode.STUDENT) @Delete('jobs/:id/bookmark') @HttpCode(204)
  removeBookmark(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.bookmark(u.id, id, false); }
}
