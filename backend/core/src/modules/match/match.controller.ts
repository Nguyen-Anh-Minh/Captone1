import { Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { MatchService } from './match.service';

@Controller('match')
export class MatchController {
  constructor(private readonly svc: MatchService) {}

  /** Open jobs ranked for the student's current CV ("Việc phù hợp với bạn"). Declared before GET / on purpose. */
  @Roles(RoleCode.STUDENT) @Get('recommended')
  recommended(@CurrentUser() u: AuthUser) { return this.svc.recommended(u.id); }

  @Roles(RoleCode.STUDENT) @Get()
  get(@CurrentUser() u: AuthUser, @Query('cvVersionId', ParseUUIDPipe) cv: string, @Query('jobId', ParseUUIDPipe) job: string) {
    return this.svc.get(u.id, cv, job);
  }
}
