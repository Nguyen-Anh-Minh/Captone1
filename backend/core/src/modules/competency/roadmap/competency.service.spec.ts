import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { JobPosting } from '../../jobs/entities/job-posting.entity';
import { JobSkillRequirement, JobsService } from '../../jobs/jobs.service';
import { SkillsService } from '../../skills/skills.service';
import { AiJobsService } from '../ai-processing/ai-jobs.service';
import { AssessmentService } from '../assessments/assessment.service';
import { CompetencyService } from './competency.service';
import { CvScope, CvScopeService } from '../cv-scope/cv-scope.service';
import { AssessedFact } from '../domain/skill-level';
import { LearningProgress, SkillLearningPlan } from '../entities/learning.entity';

const requirement = (skillId: number, skillName: string, over: Partial<JobSkillRequirement> = {}): JobSkillRequirement => ({
  jobId: 'j1', jobTitle: 'IT Support', skillId, skillName, requirement: 'REQUIRED', minProficiency: null, ...over,
});
const since = new Date('2026-11-12T00:00:00Z');
const cvSkill = (skillName: string, proficiency: number | null = null) =>
  ({ skillName, proficiency, proficiencySource: proficiency === null ? null : 'LEGACY' as const, fromCv: true });

describe('CompetencyService (roadmap v2)', () => {
  let jobs: jest.Mocked<Pick<JobsService, 'detail' | 'openJobSkillRequirements' | 'studentSectors'>>;
  let scope: CvScope;
  let assessments: jest.Mocked<Pick<AssessmentService, 'currentAssessed' | 'availability'>>;
  let progress: { findBy: jest.Mock; findOneBy: jest.Mock; create: jest.Mock; save: jest.Mock };
  let plans: { findOneBy: jest.Mock; create: jest.Mock; save: jest.Mock };
  let skills: { isActive: jest.Mock; findActive: jest.Mock };
  let aiJobs: { request: jest.Mock; complete: jest.Mock };
  let service: CompetencyService;

  beforeEach(() => {
    jobs = {
      detail: jest.fn(), openJobSkillRequirements: jest.fn().mockResolvedValue([]),
      studentSectors: jest.fn().mockResolvedValue({ sectors: ['Công nghệ thông tin'], source: 'CV' }),
    };
    scope = { cvVersionId: 'v2', since, skills: new Map() };
    assessments = { currentAssessed: jest.fn().mockResolvedValue(new Map()), availability: jest.fn().mockResolvedValue(() => true) };
    progress = { findBy: jest.fn().mockResolvedValue([]), findOneBy: jest.fn(), create: jest.fn((v) => v), save: jest.fn() };
    plans = { findOneBy: jest.fn().mockResolvedValue(null), create: jest.fn((v) => v), save: jest.fn(async (v) => v) };
    skills = { isActive: jest.fn().mockResolvedValue(true), findActive: jest.fn().mockResolvedValue({ id: 5, canonicalName: 'Docker', category: 'Tool' }) };
    aiJobs = { request: jest.fn().mockResolvedValue({ status: 'PREPARING', jobId: 'job-9' }), complete: jest.fn() };
    service = new CompetencyService(
      jobs as unknown as JobsService,
      { current: jest.fn(async () => scope) } as unknown as CvScopeService,
      assessments as unknown as AssessmentService,
      skills as unknown as SkillsService,
      aiJobs as unknown as AiJobsService,
      progress as unknown as Repository<LearningProgress>,
      plans as unknown as Repository<SkillLearningPlan>,
    );
  });

  it('classifies every required skill: CV skill to assess, missing skill to learn, assessed skill at target achieved', async () => {
    jobs.openJobSkillRequirements.mockResolvedValue([
      requirement(1, 'Docker'), requirement(2, 'Git', { minProficiency: 2 }), requirement(3, 'SQL', { minProficiency: 3 }),
    ]);
    scope.skills = new Map([[2, cvSkill('Git')], [3, cvSkill('SQL', 5)]]);
    const assessedGit: AssessedFact = { level: 2, confidence: 0.6, gradedAt: since, attemptId: 'a1' };
    assessments.currentAssessed.mockResolvedValue(new Map([[2, assessedGit]]));
    const out = await service.roadmap('s1');
    expect(out.items.map((i) => [i.skillName, i.state, i.nextAction])).toEqual([
      ['SQL', 'NEEDS_ASSESSMENT', 'ASSESS'], // declared 5/5 is not verified
      ['Docker', 'TO_LEARN', 'START'],
      ['Git', 'ACHIEVED', 'NONE'],
    ]);
    expect(out.summary).toEqual({ needsAssessment: 1, toLearn: 1, achieved: 1, inProgress: 0, ready: 0 });
    expect(assessments.currentAssessed).toHaveBeenCalledWith('s1', since);
  });

  it('a skill not in the current CV is never shown as learned from an older CV', async () => {
    jobs.openJobSkillRequirements.mockResolvedValue([requirement(1, 'Docker')]);
    progress.findBy.mockResolvedValue([{ skillId: 1, status: 'READY', updatedAt: new Date('2026-11-01T00:00:00Z') }]);
    const out = await service.roadmap('s1');
    expect(out.items[0]).toMatchObject({ state: 'TO_LEARN', progress: 'NOT_STARTED', inCv: false, level: { status: 'NOT_ASSESSED', source: 'NONE' } });
  });

  it('progress saved on the current CV leads to a re-assessment, and never changes the level', async () => {
    jobs.openJobSkillRequirements.mockResolvedValue([requirement(1, 'Docker')]);
    progress.findBy.mockResolvedValue([{ skillId: 1, status: 'READY', updatedAt: new Date('2026-11-13T00:00:00Z') }]);
    const out = await service.roadmap('s1');
    expect(out.items[0]).toMatchObject({ state: 'TO_LEARN', progress: 'READY', nextAction: 'REASSESS', level: { value: null } });
    expect(out.summary.ready).toBe(1);
  });

  it('without an analysed CV nothing earlier is counted', async () => {
    scope = { cvVersionId: null, since: null, skills: new Map() };
    jobs.openJobSkillRequirements.mockResolvedValue([requirement(1, 'Docker')]);
    const out = await service.roadmap('s1');
    expect(out.hasCv).toBe(false);
    expect(progress.findBy).not.toHaveBeenCalled();
  });

  it('checks that a target job is open and names it', async () => {
    jobs.detail.mockResolvedValue({ title: 'IT Support' } as JobPosting);
    const out = await service.roadmap('s1', 'job-1');
    expect(out).toMatchObject({ title: 'Lộ trình cho IT Support', jobId: 'job-1' });
    expect(jobs.openJobSkillRequirements).toHaveBeenCalledWith('job-1');
  });

  it('without a job, targets come from open jobs of the CV sector only (ADR-0008)', async () => {
    jobs.studentSectors.mockResolvedValue({ sectors: ['Y tế - Dược'], source: 'CV' });
    scope = { ...scope, profileField: 'Công nghệ thông tin' };
    const out = await service.roadmap('s1');
    expect(jobs.studentSectors).toHaveBeenCalledWith('v2', 'Công nghệ thông tin');
    expect(jobs.openJobSkillRequirements).toHaveBeenCalledWith(undefined, ['Y tế - Dược']);
    expect(out).toMatchObject({ title: 'Lộ trình theo việc làm ngành Y tế - Dược', sectors: ['Y tế - Dược'] });
  });

  it('refuses progress on an unknown skill', async () => {
    skills.isActive.mockResolvedValue(false);
    await expect(service.setProgress('s1', 99, 'IN_PROGRESS')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a start time from an earlier CV is not carried over', async () => {
    progress.findOneBy.mockResolvedValue({ startedAt: new Date('2026-10-01T00:00:00Z') });
    await service.setProgress('s1', 1, 'IN_PROGRESS');
    const saved = progress.save.mock.calls[0][0] as LearningProgress;
    expect(saved.startedAt!.getTime()).toBeGreaterThan(since.getTime());
  });

  it('asks for a learning plan in the background once, stores the result, then serves the cached one', async () => {
    const plan = { summary: 's', objectives: [], steps: [], practiceProject: { title: 't', description: 'd', acceptanceCriteria: [] }, resources: [], selfCheck: [] };
    expect(await service.learningPlan(5, 3)).toEqual({ status: 'PREPARING', jobId: 'job-9' });
    expect(aiJobs.request).toHaveBeenCalledWith('LEARNING_PLAN', '5:3', 'learning.plan.requested',
      { skillId: 5, targetLevel: 3, skillName: 'Docker', category: 'Tool' });
    await service.onPlanGenerated({ jobId: 'job-9', skillId: 5, targetLevel: 3, plan, model: 'learning-plan@1' });
    expect(plans.save).toHaveBeenCalledWith(expect.objectContaining({ skillId: 5, targetLevel: 3, content: plan }));
    expect(aiJobs.complete).toHaveBeenCalledWith('job-9');
    plans.findOneBy.mockResolvedValue({ skillId: 5, targetLevel: 3, content: plan, generatedBy: 'learning-plan@1' });
    expect(await service.learningPlan(5, 3)).toMatchObject({ skillId: 5, targetLevel: 3, summary: 's', aiGenerated: true });
    expect(aiJobs.request).toHaveBeenCalledTimes(1);
  });
});
