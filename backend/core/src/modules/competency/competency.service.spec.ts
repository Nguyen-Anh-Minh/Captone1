import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { JobSkillRequirement, JobsService } from '../jobs/jobs.service';
import { SkillsService } from '../skills/skills.service';
import { AssessmentService } from './assessment.service';
import { CompetencyService } from './competency.service';
import { CvScope, CvScopeService } from './cv-scope.service';
import { AssessedFact } from './domain/skill-level';
import { LearningProgress, SkillLearningPlan } from './entities/learning.entity';

const requirement = (skillId: number, skillName: string, over: Partial<JobSkillRequirement> = {}): JobSkillRequirement => ({
  jobId: 'j1', jobTitle: 'IT Support', skillId, skillName, requirement: 'REQUIRED', minProficiency: null, ...over,
});
const since = new Date('2026-11-12T00:00:00Z');
const cvSkill = (skillName: string, proficiency: number | null = null) =>
  ({ skillName, proficiency, proficiencySource: proficiency === null ? null : 'LEGACY' as const, fromCv: true });

describe('CompetencyService (roadmap v2)', () => {
  let jobs: jest.Mocked<Pick<JobsService, 'detail' | 'openJobSkillRequirements'>>;
  let scope: CvScope;
  let assessments: jest.Mocked<Pick<AssessmentService, 'currentAssessed' | 'availability'>>;
  let progress: { findBy: jest.Mock; findOneBy: jest.Mock; create: jest.Mock; save: jest.Mock };
  let plans: { findOneBy: jest.Mock; create: jest.Mock; save: jest.Mock };
  let skills: { isActive: jest.Mock; findActive: jest.Mock };
  let ai: { post: jest.Mock };
  let service: CompetencyService;

  beforeEach(() => {
    jobs = { detail: jest.fn(), openJobSkillRequirements: jest.fn().mockResolvedValue([]) };
    scope = { cvVersionId: 'v2', since, skills: new Map() };
    assessments = { currentAssessed: jest.fn().mockResolvedValue(new Map()), availability: jest.fn().mockResolvedValue(() => true) };
    progress = { findBy: jest.fn().mockResolvedValue([]), findOneBy: jest.fn(), create: jest.fn((v) => v), save: jest.fn() };
    plans = { findOneBy: jest.fn().mockResolvedValue(null), create: jest.fn((v) => v), save: jest.fn(async (v) => v) };
    skills = { isActive: jest.fn().mockResolvedValue(true), findActive: jest.fn().mockResolvedValue({ id: 5, canonicalName: 'Docker', category: 'Tool' }) };
    ai = { post: jest.fn() };
    service = new CompetencyService(
      jobs as unknown as JobsService,
      { current: jest.fn(async () => scope) } as unknown as CvScopeService,
      assessments as unknown as AssessmentService,
      skills as unknown as SkillsService,
      ai as unknown as AiClient,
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

  it('generates a learning plan once per skill and level, then serves the cached one', async () => {
    const plan = { summary: 's', objectives: [], steps: [], practiceProject: { title: 't', description: 'd', acceptanceCriteria: [] }, resources: [], selfCheck: [] };
    ai.post.mockResolvedValue({ plan, model: 'learning-plan@1' });
    const first = await service.learningPlan(5, 3);
    expect(ai.post).toHaveBeenCalledWith('/internal/ai/learning-plan', { skillName: 'Docker', category: 'Tool', targetLevel: 3 }, expect.any(Number));
    expect(first).toMatchObject({ skillId: 5, targetLevel: 3, summary: 's', aiGenerated: true });
    plans.findOneBy.mockResolvedValue({ skillId: 5, targetLevel: 3, content: plan, generatedBy: 'learning-plan@1' });
    await service.learningPlan(5, 3);
    expect(ai.post).toHaveBeenCalledTimes(1);
  });
});
