import { Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { MatchService } from './match.service';

@Controller('match')
export class MatchController {
  constructor(private readonly svc: MatchService) {}

  @Roles(RoleCode.STUDENT) @Get()
  get(@CurrentUser() u: AuthUser, @Query('cvVersionId', ParseUUIDPipe) cv: string, @Query('jobId', ParseUUIDPipe) job: string) {
    return this.svc.get(u.id, cv, job);
  }
}
