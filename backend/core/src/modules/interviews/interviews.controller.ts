import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CancelInterviewDto, InterviewQuery, RescheduleInterviewDto, ScheduleInterviewDto } from './dto/interview.dto';
import { InterviewsService } from './interviews.service';

@Controller()
export class InterviewsController {
  constructor(private readonly svc: InterviewsService) {}

  @Roles(RoleCode.BUSINESS) @Post('companies/me/applications/:applicationId/interviews')
  schedule(@CurrentUser() u: AuthUser, @Param('applicationId', ParseUUIDPipe) applicationId: string, @Body() dto: ScheduleInterviewDto) {
    return this.svc.schedule(u.id, applicationId, dto);
  }

  @Roles(RoleCode.BUSINESS) @Get('companies/me/interviews')
  companyInterviews(@CurrentUser() u: AuthUser, @Query() q: InterviewQuery) { return this.svc.listForCompany(u.id, q); }

  @Roles(RoleCode.BUSINESS) @Patch('companies/me/interviews/:id')
  reschedule(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RescheduleInterviewDto) {
    return this.svc.reschedule(u.id, id, dto);
  }

  @Roles(RoleCode.BUSINESS) @Post('companies/me/interviews/:id/cancel') @HttpCode(204)
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelInterviewDto) {
    return this.svc.cancel(u.id, id, dto);
  }

  @Roles(RoleCode.BUSINESS) @Post('companies/me/interviews/:id/complete')
  complete(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.complete(u.id, id); }

  @Roles(RoleCode.STUDENT) @Get('students/me/interviews')
  mine(@CurrentUser() u: AuthUser) { return this.svc.listForStudent(u.id); }
}
