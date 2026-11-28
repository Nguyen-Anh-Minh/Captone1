import { Body, Controller, Get, HttpCode, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { MatchService } from './match.service';
import { SimulateDto } from './dto/simulate.dto';

@Controller('match')
export class MatchController {
  constructor(private readonly svc: MatchService) {}

  /** Open jobs ranked for the student's current CV ("Việc phù hợp với bạn"). Declared before GET / on purpose. */
  @Roles(RoleCode.STUDENT) @Get('recommended')
  recommended(@CurrentUser() u: AuthUser) { return this.svc.recommended(u.id); }

  /** Career What-If: hypothetical score with skills the student plans to learn; nothing is stored. */
  @Roles(RoleCode.STUDENT) @Post('simulate') @HttpCode(200)
  simulate(@CurrentUser() u: AuthUser, @Body() dto: SimulateDto) { return this.svc.simulate(u.id, dto.jobId, dto.skillIds); }

  @Roles(RoleCode.STUDENT) @Get()
  get(@CurrentUser() u: AuthUser, @Query('cvVersionId', ParseUUIDPipe) cv: string, @Query('jobId', ParseUUIDPipe) job: string) {
    return this.svc.get(u.id, cv, job);
  }
}
