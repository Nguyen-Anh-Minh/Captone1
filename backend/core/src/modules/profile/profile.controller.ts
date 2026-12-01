import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Put, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { DeleteGapAnswerQuery, SaveGapAnswerDto } from './dto/gap-answer.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { GapAnswersService } from './gap-answers.service';
import { ProfileService } from './profile.service';

@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class ProfileController {
  constructor(private readonly svc: ProfileService, private readonly gaps: GapAnswersService) {}

  @Get('profile')
  get(@CurrentUser() u: AuthUser) { return this.svc.get(u.id); }

  @Put('profile')
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) { return this.svc.update(u.id, dto); }

  @Put('skills/:skillId') @HttpCode(204)
  upsertSkill(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) id: number, @Body() dto: UpsertSkillDto) {
    return this.svc.upsertSkill(u.id, id, dto);
  }

  @Delete('skills/:skillId') @HttpCode(204)
  removeSkill(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) id: number) { return this.svc.removeSkill(u.id, id); }

  /** Self-declared answers to missing / to-verify requirements: never part of a score (GapAnswersService). */
  @Get('gap-answers')
  listGapAnswers(@CurrentUser() u: AuthUser) { return this.gaps.list(u.id); }

  @Put('gap-answers')
  saveGapAnswer(@CurrentUser() u: AuthUser, @Body() dto: SaveGapAnswerDto) { return this.gaps.save(u.id, dto); }

  @Delete('gap-answers')
  removeGapAnswer(@CurrentUser() u: AuthUser, @Query() q: DeleteGapAnswerQuery) { return this.gaps.remove(u.id, q.kind, q.item); }
}
