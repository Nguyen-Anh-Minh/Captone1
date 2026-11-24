import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { AnalyzeJobDto, DiscoverableDto, InviteDto, RespondDto } from './dto/talent.dto';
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
