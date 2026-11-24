import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../../common/auth';
import { RoleCode } from '../../users/entities/user.entity';
import { AssessmentService } from './assessment.service';
import { AssessmentHistoryQuery, StartAssessmentDto, SubmitAssessmentDto } from './dto/assessment.dto';

/** The part of the HTTP response a controller sets with passthrough (Express or Fastify alike). */
export interface StatusSetter { status(code: number): unknown }

/** Skill levels and skill assessments of the signed-in student (owner-only; others' attempts read as 404). */
@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class AssessmentController {
  constructor(private readonly svc: AssessmentService) {}

  @Get('skill-levels')
  levels(@CurrentUser() u: AuthUser) { return this.svc.skillLevels(u.id); }

  /** 201 with the attempt, or 202 `{ status: 'PREPARING', jobId }` while the AI bank of a new skill is generated. */
  @Post('assessments') @HttpCode(201)
  async start(@CurrentUser() u: AuthUser, @Body() dto: StartAssessmentDto, @Res({ passthrough: true }) res: StatusSetter) {
    const out = await this.svc.start(u.id, dto.skillId);
    if ('jobId' in out) res.status(202);
    return out;
  }

  @Get('assessments')
  history(@CurrentUser() u: AuthUser, @Query() q: AssessmentHistoryQuery) { return this.svc.history(u.id, q.skillId); }

  @Get('assessments/:attemptId')
  get(@CurrentUser() u: AuthUser, @Param('attemptId', ParseUUIDPipe) id: string) { return this.svc.get(u.id, id); }

  @Post('assessments/:attemptId/submit') @HttpCode(200)
  submit(@CurrentUser() u: AuthUser, @Param('attemptId', ParseUUIDPipe) id: string, @Body() dto: SubmitAssessmentDto) {
    return this.svc.submit(u.id, id, dto.answers);
  }
}
