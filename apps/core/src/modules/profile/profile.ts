import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseIntPipe, Put } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode, Skill, StudentProfile, StudentSkill } from '../../entities';

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(200) headline?: string;
  @IsOptional() @IsString() @MaxLength(120) field?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @IsString() @MaxLength(4000) summary?: string;
}
export class UpsertSkillDto {
  @IsInt() @Min(1) @Max(5) proficiency: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) years?: number;
}

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(StudentProfile) private readonly profiles: Repository<StudentProfile>,
    @InjectRepository(StudentSkill) private readonly studentSkills: Repository<StudentSkill>,
    @InjectRepository(Skill) private readonly skills: Repository<Skill>,
  ) {}

  async get(userId: string) {
    const profile = await this.profiles.findOneBy({ userId });
    if (!profile) throw new NotFoundException();
    const skills = await this.studentSkills.query(
      `SELECT s.id, s.canonical_name AS name, ss.proficiency, ss.years
         FROM student_skills ss JOIN skills s ON s.id = ss.skill_id WHERE ss.student_id = $1 ORDER BY s.canonical_name`,
      [userId],
    );
    return { ...profile, skills };
  }

  async update(userId: string, dto: UpdateProfileDto) {
    await this.profiles.update({ userId }, dto);
    return this.get(userId);
  }

  async upsertSkill(userId: string, skillId: number, dto: UpsertSkillDto) {
    if (!(await this.skills.exist({ where: { id: skillId, isActive: true } }))) throw new NotFoundException('Unknown skill');
    await this.studentSkills.upsert(
      { studentId: userId, skillId, proficiency: dto.proficiency, years: dto.years?.toString() ?? null },
      ['studentId', 'skillId'],
    );
  }

  async removeSkill(userId: string, skillId: number) {
    await this.studentSkills.delete({ studentId: userId, skillId });
  }

  /** Skill catalog search for pickers. */
  catalog() { return this.skills.find({ where: { isActive: true }, order: { canonicalName: 'ASC' } }); }
}

@Controller()
export class ProfileController {
  constructor(private readonly svc: ProfileService) {}

  @Get('skills') catalog() { return this.svc.catalog(); }

  @Roles(RoleCode.STUDENT) @Get('students/me/profile')
  get(@CurrentUser() u: AuthUser) { return this.svc.get(u.id); }

  @Roles(RoleCode.STUDENT) @Put('students/me/profile')
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) { return this.svc.update(u.id, dto); }

  @Roles(RoleCode.STUDENT) @Put('students/me/skills/:skillId') @HttpCode(204)
  upsertSkill(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) id: number, @Body() dto: UpsertSkillDto) {
    return this.svc.upsertSkill(u.id, id, dto);
  }

  @Roles(RoleCode.STUDENT) @Delete('students/me/skills/:skillId') @HttpCode(204)
  removeSkill(@CurrentUser() u: AuthUser, @Param('skillId', ParseIntPipe) id: number) { return this.svc.removeSkill(u.id, id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([StudentProfile, StudentSkill, Skill])],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
