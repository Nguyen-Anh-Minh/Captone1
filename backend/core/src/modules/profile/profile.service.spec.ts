import { NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { SkillsService } from '../skills/skills.service';
import { StudentProfile } from './entities/student-profile.entity';
import { StudentSkill } from './entities/student-skill.entity';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let profiles: jest.Mocked<Pick<Repository<StudentProfile>, 'findOneBy' | 'update'>>;
  let studentSkills: jest.Mocked<Pick<Repository<StudentSkill>, 'find' | 'upsert' | 'delete'>>;
  let skills: jest.Mocked<Pick<SkillsService, 'isActive'>>;
  let service: ProfileService;

  beforeEach(() => {
    profiles = { findOneBy: jest.fn(), update: jest.fn() };
    studentSkills = { find: jest.fn(), upsert: jest.fn(), delete: jest.fn() };
    skills = { isActive: jest.fn() };
    service = new ProfileService(
      profiles as unknown as Repository<StudentProfile>,
      studentSkills as unknown as Repository<StudentSkill>,
      skills as unknown as SkillsService,
      {} as DataSource,
    );
  });

  it('returns 404 when the student has no profile', async () => {
    profiles.findOneBy.mockResolvedValue(null);
    await expect(service.get('u1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the profile with skills as { id, name, proficiency, years }', async () => {
    profiles.findOneBy.mockResolvedValue({ userId: 'u1', headline: 'Dev' } as StudentProfile);
    studentSkills.find.mockResolvedValue([
      { studentId: 'u1', skillId: 3, proficiency: 4, years: '1.5', sourceCvVersionId: null,
        skill: { id: 3, canonicalName: 'TypeScript' } } as StudentSkill,
    ]);
    const out = await service.get('u1');
    expect(out.skills).toEqual([{ id: 3, name: 'TypeScript', proficiency: 4, years: '1.5', sourceCvVersionId: null }]);
  });

  it('rejects unknown or inactive skills', async () => {
    skills.isActive.mockResolvedValue(false);
    await expect(service.upsertSkill('u1', 99, { proficiency: 3 })).rejects.toThrow('Unknown skill');
    expect(studentSkills.upsert).not.toHaveBeenCalled();
  });

  it('upserts on (studentId, skillId) and stores years as decimal text', async () => {
    skills.isActive.mockResolvedValue(true);
    await service.upsertSkill('u1', 3, { proficiency: 5, years: 2 });
    await service.upsertSkill('u1', 4, { proficiency: 1 });
    expect(studentSkills.upsert).toHaveBeenNthCalledWith(1,
      { studentId: 'u1', skillId: 3, proficiency: 5, years: '2', sourceCvVersionId: null }, ['studentId', 'skillId']);
    expect(studentSkills.upsert).toHaveBeenNthCalledWith(2,
      { studentId: 'u1', skillId: 4, proficiency: 1, years: null, sourceCvVersionId: null }, ['studentId', 'skillId']);
  });

  it('only removes the skill of the current student', async () => {
    await service.removeSkill('u1', 3);
    expect(studentSkills.delete).toHaveBeenCalledWith({ studentId: 'u1', skillId: 3 });
  });

  it('records AI consent and reports it', async () => {
    await service.giveAiConsent('u1');
    expect(profiles.update).toHaveBeenCalledWith({ userId: 'u1' }, { aiConsentAt: expect.any(Date) });
    profiles.findOneBy.mockResolvedValueOnce({ userId: 'u1', aiConsentAt: null } as StudentProfile)
      .mockResolvedValueOnce({ userId: 'u1', aiConsentAt: new Date() } as StudentProfile);
    expect(await service.hasAiConsent('u1')).toBe(false);
    expect(await service.hasAiConsent('u1')).toBe(true);
  });
});
