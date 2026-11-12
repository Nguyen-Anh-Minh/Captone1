import { Body, Controller, Get, Param, ParseIntPipe, Put, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CompetencyService } from './competency.service';
import { LearningPlanQuery, RoadmapQuery, UpdateProgressDto } from './dto/roadmap.dto';

/** ST-12 learning roadmap of the signed-in student, always computed from the current CV. */
@Roles(RoleCode.STUDENT)
@Controller('students/me/roadmap')
export class CompetencyController {
  constructor(private readonly svc: CompetencyService) {}

  @Get()
  mine(@CurrentUser() u: AuthUser, @Query() q: RoadmapQuery) { return this.svc.roadmap(u.id, q.jobId); }

  @Put('skills/:skillId/progress')
  progress(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) skillId: number, @Body() dto: UpdateProgressDto) {
    return this.svc.setProgress(u.id, skillId, dto.status);
  }

  @Get('skills/:skillId/plan')
  plan(@Param('skillId', ParseIntPipe) skillId: number, @Query() q: LearningPlanQuery) {
    return this.svc.learningPlan(skillId, q.targetLevel);
  }
}
