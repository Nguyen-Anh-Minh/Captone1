import { NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobSkillRequirement, JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { CompetencyService } from './competency.service';
import { SkillRoadmap, SkillRoadmapItem } from './entities/skill-roadmap.entity';

const requirement = (skillId: number, skillName: string, over: Partial<JobSkillRequirement> = {}): JobSkillRequirement => ({
  jobId: 'j1', jobTitle: 'IT Support', skillId, skillName, requirement: 'REQUIRED', minProficiency: null, ...over,
});

describe('CompetencyService', () => {
  let jobs: jest.Mocked<Pick<JobsService, 'detail' | 'openJobSkillRequirements'>>;
  let profiles: jest.Mocked<Pick<ProfileService, 'skillLevels'>>;
  let roadmaps: { findOne: jest.Mock; findOneOrFail: jest.Mock };
  let items: { findOne: jest.Mock; update: jest.Mock };
  let txRoadmaps: { save: jest.Mock; create: jest.Mock };
  let txItems: { delete: jest.Mock; insert: jest.Mock };
  let service: CompetencyService;

  /** What findOneOrFail returns after a build: the rows the transaction inserted, with skill names. */
  const stored = () => {
    const rows = (txItems.insert.mock.calls.at(-1)?.[0] ?? []) as SkillRoadmapItem[];
    return {
      id: 'r1', studentId: 's1', jobId: null, title: 'T', createdAt: new Date(), updatedAt: new Date(),
      items: rows.map((r, i) => ({ ...r, id: String(i + 1), skill: { canonicalName: `skill-${r.skillId}` } })),
    } as unknown as SkillRoadmap;
  };

  beforeEach(() => {
    jobs = { detail: jest.fn(), openJobSkillRequirements: jest.fn().mockResolvedValue([]) };
    profiles = { skillLevels: jest.fn().mockResolvedValue(new Map()) };
    roadmaps = { findOne: jest.fn().mockResolvedValue(null), findOneOrFail: jest.fn(async () => stored()) };
    items = { findOne: jest.fn(), update: jest.fn() };
    txRoadmaps = { create: jest.fn((v) => v), save: jest.fn(async (v) => ({ id: 'r1', ...v })) };
    txItems = { delete: jest.fn(), insert: jest.fn() };
    const em = {
      getRepository: (e: unknown) => (e === SkillRoadmap ? txRoadmaps : txItems),
    } as unknown as EntityManager;
    const ds = { transaction: (fn: (m: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    service = new CompetencyService(
      ds,
      jobs as unknown as JobsService,
      profiles as unknown as ProfileService,
      roadmaps as unknown as Repository<SkillRoadmap>,
      items as unknown as Repository<SkillRoadmapItem>,
    );
  });

  it('builds the all-jobs roadmap on first request from job skills minus the student skills', async () => {
    jobs.openJobSkillRequirements.mockResolvedValue([
      requirement(1, 'Docker'), requirement(2, 'Linux', { minProficiency: 2 }), requirement(3, 'Git'),
    ]);
    profiles.skillLevels.mockResolvedValue(new Map([[2, 4]]));
    const out = await service.mine('s1');
    expect(jobs.detail).not.toHaveBeenCalled();
    expect(txRoadmaps.create).toHaveBeenCalledWith(expect.objectContaining({ studentId: 's1', jobId: null, targetKey: 'ALL' }));
    expect(out.items.map((i) => i.skillId).sort()).toEqual([1, 3]);
    expect(out.items[0]).toMatchObject({ status: 'NOT_STARTED', weekFrom: 1, weekTo: 3, estimatedHours: 30 });
    expect(out.progress).toEqual({ completed: 0, total: 2, percent: 0 });
    expect(out.source).toBe('CORE_SKILL_GAP');
  });

  it('returns the stored roadmap without rebuilding it', async () => {
    roadmaps.findOne.mockResolvedValue({ id: 'r1', items: [] } as unknown as SkillRoadmap);
    await service.mine('s1', 'job-1');
    expect(roadmaps.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { studentId: 's1', targetKey: 'job-1' } }));
    expect(jobs.openJobSkillRequirements).not.toHaveBeenCalled();
  });

  it('checks that a target job is open (404 comes from JobsService.detail)', async () => {
    jobs.detail.mockRejectedValue(new NotFoundException());
    await expect(service.mine('s1', 'closed-job')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refresh keeps progress of skills still missing and keeps finished skills', async () => {
    roadmaps.findOne.mockResolvedValue({
      id: 'r1', studentId: 's1', items: [
        { skillId: 1, status: 'IN_PROGRESS', completedAt: null },
        { skillId: 9, status: 'COMPLETED', completedAt: new Date(), priority: 2, targetLevel: 3, demandCount: 1, estimatedHours: '30.00' },
        { skillId: 8, status: 'NOT_STARTED', completedAt: null },
      ],
    } as unknown as SkillRoadmap);
    jobs.openJobSkillRequirements.mockResolvedValue([requirement(1, 'Docker'), requirement(2, 'Linux')]);
    await service.refresh('s1');
    expect(txItems.delete).toHaveBeenCalledWith({ roadmapId: 'r1' });
    const rows = txItems.insert.mock.calls[0][0] as SkillRoadmapItem[];
    expect(rows.map((r) => [r.skillId, r.status])).toEqual([[1, 'IN_PROGRESS'], [2, 'NOT_STARTED'], [9, 'COMPLETED']]);
  });

  describe('updateItem', () => {
    it('reports another student\'s item as not found', async () => {
      items.findOne.mockResolvedValue({ id: '5', roadmap: { studentId: 'other' } });
      await expect(service.updateItem('s1', '5', 'COMPLETED')).rejects.toBeInstanceOf(NotFoundException);
      expect(items.update).not.toHaveBeenCalled();
    });

    it('stamps completedAt when done and clears it when reopened', async () => {
      items.findOne.mockResolvedValue({ id: '5', roadmapId: 'r1', completedAt: null, roadmap: { studentId: 's1' } });
      await service.updateItem('s1', '5', 'COMPLETED');
      expect(items.update).toHaveBeenLastCalledWith('5', { status: 'COMPLETED', completedAt: expect.any(Date) });
      await service.updateItem('s1', '5', 'IN_PROGRESS');
      expect(items.update).toHaveBeenLastCalledWith('5', { status: 'IN_PROGRESS', completedAt: null });
    });
  });

  it('title names the target job', async () => {
    jobs.detail.mockResolvedValue({ title: 'IT Support' } as JobPosting);
    await service.mine('s1', 'job-1');
    expect(txRoadmaps.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Lộ trình cho IT Support', targetKey: 'job-1' }));
  });
});
