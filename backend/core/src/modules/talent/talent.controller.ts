import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { Public } from '../../common/auth/decorators';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { AnalyzeJobDto, DiscoverableDto, InviteDto, PublicProfileDto, RespondDto } from './dto/talent.dto';
import { PublicProfileService } from './public-profile.service';
import { TalentService } from './talent.service';

@Roles(RoleCode.BUSINESS)
@Controller('companies/me/jobs')
export class EmployerTalentController {
  constructor(private readonly svc: TalentService) {}

  @Post('analyze') analyze(@Body() dto: AnalyzeJobDto) { return this.svc.analyzeJob(dto); }

  @Get(':id/talent')
  search(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.search(u.id, id); }

  @Post(':id/talent/:ref/invite')
  invite(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('ref') ref: string, @Body() dto: InviteDto) {
    return this.svc.invite(u.id, id, ref, dto.message);
  }
}

@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class StudentTalentController {
  constructor(private readonly svc: TalentService) {}

  @Get('invitations') list(@CurrentUser() u: AuthUser) { return this.svc.myInvitations(u.id); }

  @Post('invitations/:id/respond')
  respond(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RespondDto) {
    return this.svc.respond(u.id, id, dto.decision);
  }

  @Put('discoverable')
  discoverable(@CurrentUser() u: AuthUser, @Body() dto: DiscoverableDto) { return this.svc.setDiscoverable(u.id, dto.discoverable); }
}

@Roles(RoleCode.STUDENT)
@Controller('students/me/public-profile')
export class StudentPublicProfileController {
  constructor(private readonly svc: PublicProfileService) {}

  @Get() setting(@CurrentUser() u: AuthUser) { return this.svc.setting(u.id); }
  @Put() set(@CurrentUser() u: AuthUser, @Body() dto: PublicProfileDto) { return this.svc.set(u.id, dto.enabled); }
}

/** Anyone with the link: no sign-in. The slug is random and dies when the student turns the profile off. */
@Public()
@Controller('public/profiles')
export class PublicProfileController {
  constructor(private readonly svc: PublicProfileService) {}

  @Get(':slug') view(@Param('slug') slug: string) { return this.svc.view(slug.slice(0, 32)); }
}
