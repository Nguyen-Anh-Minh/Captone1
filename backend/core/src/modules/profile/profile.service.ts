import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SkillsService } from '../skills/skills.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { StudentProfile } from './entities/student-profile.entity';
import { StudentSkill } from './entities/student-skill.entity';

/** A profile skill reduced to its level facts; `fromCv` = it came from a parsed CV version. */
export interface ProfileSkillFact {
  proficiency: number | null;
  proficiencySource: 'LEGACY' | 'SELF_REPORTED' | null;
  fromCv: boolean;
}

export interface CurrentCvSkills {
  /** Parsed CV version the profile skills were synced from; null = no analysed CV. */
  cvVersionId: string | null;
  skills: Map<number, ProfileSkillFact & { skillName: string }>;
}

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(StudentProfile) private readonly profiles: Repository<StudentProfile>,
    @InjectRepository(StudentSkill) private readonly studentSkills: Repository<StudentSkill>,
    private readonly skills: SkillsService,
    private readonly ds: DataSource,
  ) {}

  async get(userId: string) {
    const profile = await this.profiles.findOneBy({ userId });
    if (!profile) throw new NotFoundException();
    const rows = await this.studentSkills.find({
      where: { studentId: userId },
      relations: { skill: true },
      order: { skill: { canonicalName: 'ASC' } },
    });
    const skills = rows.map((r) => ({
      id: r.skillId, name: r.skill.canonicalName, proficiency: r.proficiency, proficiencySource: r.proficiencySource,
      years: r.years, sourceCvVersionId: r.sourceCvVersionId,
    }));
    return { ...profile, skills };
  }

  /** Talent search pool: students who opted in and have an analysed CV. */
  async discoverable(limit = 300): Promise<{ studentId: string; cvVersionId: string }[]> {
    const rows = await this.profiles.createQueryBuilder('p')
      .select(['p.userId', 'p.cvSourceVersionId'])
      .where('p.discoverable = 1 AND p.cvSourceVersionId IS NOT NULL')
      .orderBy('p.discoverableAt', 'DESC').take(limit).getMany();
    return rows.map((r) => ({ studentId: r.userId, cvVersionId: r.cvSourceVersionId as string }));
  }

  async setDiscoverable(userId: string, on: boolean) {
    await this.profiles.update({ userId }, { discoverable: on, discoverableAt: on ? new Date() : null });
    return { discoverable: on };
  }

  async update(userId: string, dto: UpdateProfileDto) {
    await this.profiles.update({ userId }, dto);
    return this.get(userId);
  }

  async upsertSkill(userId: string, skillId: number, dto: UpsertSkillDto) {
    if (!(await this.skills.isActive(skillId))) throw new NotFoundException('Unknown skill');
    await this.studentSkills.upsert(
      {
        studentId: userId, skillId, proficiency: dto.proficiency, proficiencySource: 'SELF_REPORTED',
        years: dto.years?.toString() ?? null, sourceCvVersionId: null,
      },
      ['studentId', 'skillId'],
    );
  }

  /** Atomically replaces the declared skill set with the subset confirmed from one CV version. */
  async replaceSkillsFromCv(
    userId: string,
    versionId: string,
    skills: Array<{ skillId: number; proficiency: number; years?: number }>,
  ) {
    const ids = skills.map((skill) => skill.skillId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Duplicate skill selection');
    const active = await Promise.all(ids.map((id) => this.skills.isActive(id)));
    if (active.some((isActive) => !isActive)) throw new NotFoundException('Unknown skill');

    await this.ds.transaction(async (manager) => {
      const repo = manager.getRepository(StudentSkill);
      await repo.delete({ studentId: userId });
      if (skills.length > 0) {
        await repo.save(skills.map((skill) => repo.create({
          studentId: userId,
          skillId: skill.skillId,
          proficiency: skill.proficiency,
          proficiencySource: 'SELF_REPORTED',
          years: skill.years?.toString() ?? null,
          sourceCvVersionId: versionId,
        })));
      }
    });
    return this.get(userId);
  }

  /** Idempotently synchronizes literal parsed CV sections and skills after AI parsing completes. */
  async syncFromParsedCv(userId: string, versionId: string, sections: Record<string, string>, skillIds: number[]) {
    const ids = [...new Set(skillIds)];
    const active = await Promise.all(ids.map((id) => this.skills.isActive(id)));
    if (active.some((isActive) => !isActive)) throw new NotFoundException('Unknown skill from CV');

    await this.ds.transaction(async (manager) => {
      const profileRepo = manager.getRepository(StudentProfile);
      const profile = await profileRepo.findOneBy({ userId });
      if (!profile) throw new NotFoundException();
      const skillRepo = manager.getRepository(StudentSkill);
      const existing = await skillRepo.findBy({ studentId: userId });
      const previous = new Map(existing.map((row) => [row.skillId, row]));
      await skillRepo.delete({ studentId: userId });
      if (ids.length) {
        await skillRepo.save(ids.map((skillId) => {
          const prior = previous.get(skillId);
          return skillRepo.create({
            studentId: userId,
            skillId,
            proficiency: prior?.proficiency ?? null,
            proficiencySource: prior?.proficiency == null ? null : prior.proficiencySource ?? 'LEGACY',
            years: prior?.years ?? null,
            sourceCvVersionId: versionId,
          });
        }));
      }
      profile.cvFacts = sections;
      profile.cvSourceVersionId = versionId;
      await profileRepo.save(profile);
    });
    return this.get(userId);
  }

  /** Removes CV-derived profile content when the student's only active CV is deleted. */
  async clearCvData(userId: string) {
    await this.ds.transaction(async (manager) => {
      await manager.getRepository(StudentSkill).delete({ studentId: userId });
      await manager.getRepository(StudentProfile).update({ userId }, { cvFacts: null, cvSourceVersionId: null });
    });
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

  /**
   * Skills of the student's current CV (the parsed version last synced into the profile), reduced to their
   * level facts. Skills of a deleted or older CV, or seed rows without a CV source, are not included:
   * levels, assessments and the roadmap only consider what the current CV says.
   */
  async currentCvSkills(userId: string): Promise<CurrentCvSkills> {
    const profile = await this.profiles.findOneBy({ userId });
    const cvVersionId = profile?.cvSourceVersionId ?? null;
    if (!cvVersionId) return { cvVersionId: null, skills: new Map() };
    const rows = await this.studentSkills.find({
      where: { studentId: userId, sourceCvVersionId: cvVersionId },
      relations: { skill: true },
      order: { skill: { canonicalName: 'ASC' } },
    });
    return {
      cvVersionId,
      skills: new Map(rows.map((r) => [r.skillId, {
        skillName: r.skill.canonicalName, proficiency: r.proficiency, proficiencySource: r.proficiencySource, fromCv: true,
      }])),
    };
  }

}
