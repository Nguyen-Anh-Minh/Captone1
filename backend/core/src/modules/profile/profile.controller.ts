import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { ProfileService } from './profile.service';

@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class ProfileController {
  constructor(private readonly svc: ProfileService) {}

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
}
