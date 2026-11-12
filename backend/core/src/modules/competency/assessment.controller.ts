import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { AssessmentService } from './assessment.service';
import { AssessmentHistoryQuery, StartAssessmentDto, SubmitAssessmentDto } from './dto/assessment.dto';

/** Skill levels and skill assessments of the signed-in student (owner-only; others' attempts read as 404). */
@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class AssessmentController {
  constructor(private readonly svc: AssessmentService) {}

  @Get('skill-levels')
  levels(@CurrentUser() u: AuthUser) { return this.svc.skillLevels(u.id); }

  @Post('assessments') @HttpCode(201)
  start(@CurrentUser() u: AuthUser, @Body() dto: StartAssessmentDto) { return this.svc.start(u.id, dto.skillId); }

  @Get('assessments')
  history(@CurrentUser() u: AuthUser, @Query() q: AssessmentHistoryQuery) { return this.svc.history(u.id, q.skillId); }

  @Get('assessments/:attemptId')
  get(@CurrentUser() u: AuthUser, @Param('attemptId', ParseUUIDPipe) id: string) { return this.svc.get(u.id, id); }

  @Post('assessments/:attemptId/submit') @HttpCode(200)
  submit(@CurrentUser() u: AuthUser, @Param('attemptId', ParseUUIDPipe) id: string, @Body() dto: SubmitAssessmentDto) {
    return this.svc.submit(u.id, id, dto.answers);
  }
}
