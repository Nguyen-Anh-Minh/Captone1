import { Body, Controller, Get, Param, ParseIntPipe, Put, Query, Res } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../../common/auth';
import { RoleCode } from '../../users/entities/user.entity';
import { StatusSetter } from '../assessments/assessment.controller';
import { CompetencyService } from './competency.service';
import { LearningPlanQuery, RoadmapQuery, UpdateProgressDto } from './dto/roadmap.dto';

/** ST-12 learning roadmap of the signed-in student, always computed from the current CV. */
@Roles(RoleCode.STUDENT)
@Controller('students/me/roadmap')
export class CompetencyController {
  constructor(private readonly svc: CompetencyService) {}

  @Get()
  mine(@CurrentUser() u: AuthUser, @Query() q: RoadmapQuery) { return this.svc.roadmap(u.id, q.jobId, q.hoursPerWeek); }

  @Put('skills/:skillId/progress')
  progress(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) skillId: number, @Body() dto: UpdateProgressDto) {
    return this.svc.setProgress(u.id, skillId, dto.status);
  }

  /** Open jobs that ask for this skill (each item of the roadmap links to them). */
  @Get('skills/:skillId/jobs')
  jobs(@Param('skillId', ParseIntPipe) skillId: number) { return this.svc.skillJobs(skillId); }

  /** 200 with the plan, or 202 `{ status: 'PREPARING', jobId }` while it is generated in the background. */
  @Get('skills/:skillId/plan')
  async plan(@Param('skillId', ParseIntPipe) skillId: number, @Query() q: LearningPlanQuery, @Res({ passthrough: true }) res: StatusSetter) {
    const out = await this.svc.learningPlan(skillId, q.targetLevel);
    if ('jobId' in out) res.status(202);
    return out;
  }
}
