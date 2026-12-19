import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, In, Repository } from 'typeorm';
import { SkillsService } from '../skills/skills.service';
import { salaryRangeValid } from './domain/preferences';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpsertSkillDto } from './dto/upsert-skill.dto';
import { PublicScope, StudentProfile } from './entities/student-profile.entity';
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
  /** The profile's "Lĩnh vực" (student's choice); the roadmap falls back to its sector when the CV shows none (ADR-0008). */
  profileField?: string | null;
}

/** Previous behaviour: only CV skills (besides verified levels and what the student wrote). */
export const DEFAULT_PUBLIC_SCOPE: PublicScope = { cvSkills: true, education: false, experience: false, certifications: false };

export interface PublicOptions { expiresInDays?: number | null; scope?: PublicScope; regenerate?: boolean }
export interface PublicSetting {
  enabled: boolean; slug: string | null; since: Date | null; expiresAt: Date | null; expired: boolean; scope: PublicScope;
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
      // Dictionary category (Language, Framework, Tool, Cloud, Domain, Soft skill): lets the profile group skills.
      category: r.skill.category ?? null,
    }));
    return { ...profile, skills };
  }

  /** Talent search pool: students who opted in and have an analysed CV, on an active (not locked, not deleted) account. */
  async discoverable(limit = 300): Promise<{ studentId: string; cvVersionId: string }[]> {
    const rows = await this.profiles.createQueryBuilder('p')
      .innerJoin('users', 'u', "u.id = p.user_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL")
      .select(['p.userId', 'p.cvSourceVersionId'])
      .where('p.discoverable = 1 AND p.cvSourceVersionId IS NOT NULL')
      .orderBy('p.discoverableAt', 'DESC').limit(limit).getMany(); // limit, not take: take + join wraps the query in a DISTINCT subquery that drops p.discoverable_at
    return rows.map((r) => ({ studentId: r.userId, cvVersionId: r.cvSourceVersionId as string }));
  }

  async setDiscoverable(userId: string, on: boolean) {
    await this.profiles.update({ userId }, { discoverable: on, discoverableAt: on ? new Date() : null });
    return { discoverable: on };
  }

  /** Turns the public competency profile on (new random link) or off (link dies). */
  /**
   * Turns the public profile (Skill Passport) on or off. Turning it on while it is already on keeps the same link unless
   * `regenerate` (old link stops working); options (expiry, shared sections) are updated either way. Off clears all.
   */
  async setPublic(userId: string, on: boolean, opts: PublicOptions = {}): Promise<PublicSetting> {
    if (!on) {
      await this.profiles.update({ userId }, { publicSlug: null, publicSince: null, publicExpiresAt: null, publicScope: null });
      return this.publicSetting(userId);
    }
    const current = await this.profiles.findOne({ where: { userId }, select: ['userId', 'publicSlug', 'publicScope', 'publicExpiresAt'] });
    const keep = Boolean(current?.publicSlug) && !opts.regenerate;
    const patch: Partial<StudentProfile> = {
      publicScope: opts.scope ?? current?.publicScope ?? null,
    };
    if (opts.expiresInDays !== undefined) {
      patch.publicExpiresAt = opts.expiresInDays ? new Date(Date.now() + opts.expiresInDays * 86_400_000) : null;
    }
    if (!keep) {
      patch.publicSlug = randomBytes(12).toString('base64url');
      patch.publicSince = new Date();
    }
    await this.profiles.update({ userId }, patch);
    return this.publicSetting(userId);
  }

  async publicSetting(userId: string): Promise<PublicSetting> {
    const p = await this.profiles.findOne({
      where: { userId }, select: ['userId', 'publicSlug', 'publicSince', 'publicExpiresAt', 'publicScope'],
    });
    const expired = Boolean(p?.publicExpiresAt && p.publicExpiresAt.getTime() <= Date.now());
    return {
      enabled: Boolean(p?.publicSlug), slug: p?.publicSlug ?? null, since: p?.publicSince ?? null,
      expiresAt: p?.publicExpiresAt ?? null, expired, scope: { ...DEFAULT_PUBLIC_SCOPE, ...(p?.publicScope ?? {}) },
    };
  }

  /**
   * Owner of a public profile link, or null when the link is unknown, turned off, expired, or the account is not usable
   * (locked, pending or soft-deleted by an Admin): a link must never outlive the account behind it.
   */
  async findByPublicSlug(slug: string): Promise<StudentProfile | null> {
    return this.profiles.createQueryBuilder('p')
      .innerJoin('users', 'u', "u.id = p.user_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL")
      .where('p.public_slug = :slug', { slug })
      .andWhere('(p.public_expires_at IS NULL OR p.public_expires_at > UTC_TIMESTAMP(3))')
      .getOne();
  }

  async update(userId: string, dto: UpdateProfileDto) {
    if (dto.desiredSalaryMin !== undefined || dto.desiredSalaryMax !== undefined) {
      const stored = await this.profiles.findOne({ where: { userId }, select: ['userId', 'desiredSalaryMin', 'desiredSalaryMax'] });
      const min = dto.desiredSalaryMin !== undefined ? dto.desiredSalaryMin : stored?.desiredSalaryMin ?? null;
      const max = dto.desiredSalaryMax !== undefined ? dto.desiredSalaryMax : stored?.desiredSalaryMax ?? null;
      if (!salaryRangeValid(min, max)) {
        throw new BadRequestException('Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.');
      }
    }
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
      // Lock only this student's profile row (primary key): syncs of the same student run one after another.
      // Then touch student_skills by exact primary key only. The former `DELETE ... WHERE student_id = ?` on a student
      // with no rows took a gap lock; two new students next to each other in the index then both inserted into that
      // gap and deadlocked (seen when several CVs finished parsing at once, R-M0-03).
      await manager.query('SELECT user_id FROM student_profiles WHERE user_id = ? FOR UPDATE', [userId]);
      const profileRepo = manager.getRepository(StudentProfile);
      const profile = await profileRepo.findOneBy({ userId });
      if (!profile) throw new NotFoundException();
      const skillRepo = manager.getRepository(StudentSkill);
      const existing = await skillRepo.findBy({ studentId: userId });
      const previous = new Map(existing.map((row) => [row.skillId, row]));
      const keep = new Set(ids);
      const stale = existing.filter((row) => !keep.has(row.skillId)).map((row) => row.skillId);
      if (stale.length) await skillRepo.delete({ studentId: userId, skillId: In(stale) });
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

  /** Consent can be withdrawn at any time (audit item 8); the next upload asks for it again (428). */
  async withdrawAiConsent(userId: string) {
    await this.profiles.update({ userId }, { aiConsentAt: null });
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
    const profileField = profile?.field ?? null;
    if (!cvVersionId) return { cvVersionId: null, skills: new Map(), profileField };
    const rows = await this.studentSkills.find({
      where: { studentId: userId, sourceCvVersionId: cvVersionId },
      relations: { skill: true },
      order: { skill: { canonicalName: 'ASC' } },
    });
    return {
      cvVersionId,
      profileField,
      skills: new Map(rows.map((r) => [r.skillId, {
        skillName: r.skill.canonicalName, proficiency: r.proficiency, proficiencySource: r.proficiencySource, fromCv: true,
      }])),
    };
  }

}
