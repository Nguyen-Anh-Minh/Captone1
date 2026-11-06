import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SkillsService } from '../skills/skills.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { StudentProfile } from './entities/student-profile.entity';
import { StudentSkill } from './entities/student-skill.entity';

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(StudentProfile) private readonly profiles: Repository<StudentProfile>,
    @InjectRepository(StudentSkill) private readonly studentSkills: Repository<StudentSkill>,
    private readonly skills: SkillsService,
  ) {}

  async get(userId: string) {
    const profile = await this.profiles.findOneBy({ userId });
    if (!profile) throw new NotFoundException();
    const rows = await this.studentSkills.find({
      where: { studentId: userId },
      relations: { skill: true },
      order: { skill: { canonicalName: 'ASC' } },
    });
    const skills = rows.map((r) => ({ id: r.skillId, name: r.skill.canonicalName, proficiency: r.proficiency, years: r.years }));
    return { ...profile, skills };
  }

  async update(userId: string, dto: UpdateProfileDto) {
    await this.profiles.update({ userId }, dto);
    return this.get(userId);
  }

  async upsertSkill(userId: string, skillId: number, dto: UpsertSkillDto) {
    if (!(await this.skills.isActive(skillId))) throw new NotFoundException('Unknown skill');
    await this.studentSkills.upsert(
      { studentId: userId, skillId, proficiency: dto.proficiency, years: dto.years?.toString() ?? null },
      ['studentId', 'skillId'],
    );
  }

  async removeSkill(userId: string, skillId: number) {
    await this.studentSkills.delete({ studentId: userId, skillId });
  }

  /** ST-20: the AI-processing notice must be accepted before the first CV analysis. */
  async giveAiConsent(userId: string) {
    await this.profiles.update({ userId }, { aiConsentAt: new Date() });
  }

  async hasAiConsent(userId: string): Promise<boolean> {
    const profile = await this.profiles.findOneBy({ userId });
    return profile?.aiConsentAt != null;
  }

  /** skillId -> proficiency (1–5) of the student's declared skills, for the skill gap (ST-12). */
  async skillLevels(userId: string): Promise<Map<number, number>> {
    const rows = await this.studentSkills.find({ where: { studentId: userId }, select: ['skillId', 'proficiency'] });
    return new Map(rows.map((r) => [r.skillId, r.proficiency]));
  }
}
