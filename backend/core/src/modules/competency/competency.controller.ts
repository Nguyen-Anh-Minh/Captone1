import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CompetencyService } from './competency.service';
import { RoadmapQuery, UpdateRoadmapItemDto } from './dto/roadmap.dto';

/** ST-12 learning roadmap of the signed-in student. */
@Roles(RoleCode.STUDENT)
@Controller('students/me/roadmap')
export class CompetencyController {
  constructor(private readonly svc: CompetencyService) {}

  @Get()
  mine(@CurrentUser() u: AuthUser, @Query() q: RoadmapQuery) { return this.svc.mine(u.id, q.jobId); }

  @Post('refresh') @HttpCode(200)
  refresh(@CurrentUser() u: AuthUser, @Query() q: RoadmapQuery) { return this.svc.refresh(u.id, q.jobId); }

  @Put('items/:id')
  updateItem(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRoadmapItemDto) {
    return this.svc.updateItem(u.id, String(id), dto.status);
  }
}
