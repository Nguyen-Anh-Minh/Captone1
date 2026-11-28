import { Controller, Get, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../../common/auth';
import { RoleCode } from '../../users/entities/user.entity';
import { CareerService } from './career.service';
import { RadarQueryDto } from './career.dto';

/** Student career intelligence (MASTER PROMPT §14, §17): data only, no LLM, no inferred level. */
@Roles(RoleCode.STUDENT)
@Controller('students/me/career')
export class CareerController {
  constructor(private readonly svc: CareerService) {}

  /** Skill Opportunity Radar: ?sector=&location=&limit= */
  @Get('radar') radar(@CurrentUser() u: AuthUser, @Query() q: RadarQueryDto) { return this.svc.radar(u.id, q); }

  /** Career DNA: the student's skills on the career taxonomy. */
  @Get('dna') dna(@CurrentUser() u: AuthUser) { return this.svc.dna(u.id); }

  /** Career Mobility Map: direct / related / transfer directions with what to learn and licence limits. */
  @Get('mobility') mobility(@CurrentUser() u: AuthUser) { return this.svc.mobility(u.id); }
}
