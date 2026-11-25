import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { JobsService } from '../../jobs/jobs.service';
import { SkillsService } from '../../skills/skills.service';
import { AiJobsService } from '../ai-processing/ai-jobs.service';
import { AssessmentService } from '../assessments/assessment.service';
import { CvScopeService } from '../cv-scope/cv-scope.service';
import { LearningStatus, planRoadmap, RoadmapItem } from '../domain/roadmap-plan';
import { guidanceFor } from '../domain/skill-gap';
import { resolveSkillLevel } from '../domain/skill-level';
import { LearningPlanContent, LearningProgress, SkillLearningPlan } from '../entities/learning.entity';

const isDuplicateKey = (e: unknown) =>
  e instanceof QueryFailedError && (e.driverError as { code?: string } | undefined)?.code === 'ER_DUP_ENTRY';

/**
 * ST-12 learning roadmap, computed on every read from the current CV, assessed levels and what open jobs
 * ask for (nothing about the roadmap itself is stored, so a new CV or assessment shows at once).
 * Only the student's learning progress and the shared AI learning plans are persisted.
 */
@Injectable()
export class CompetencyService {
  constructor(
    private readonly jobs: JobsService,
    private readonly scope: CvScopeService,
    private readonly assessments: AssessmentService,
    private readonly skills: SkillsService,
    private readonly aiJobs: AiJobsService,
    @InjectRepository(LearningProgress) private readonly progress: Repository<LearningProgress>,
    @InjectRepository(SkillLearningPlan) private readonly plans: Repository<SkillLearningPlan>,
  ) {}

  async roadmap(studentId: string, jobId?: string) {
    const job = jobId ? await this.jobs.detail(jobId) : null; // 404 unless the job is open
    const scope = await this.scope.current(studentId);
    // ADR-0008: without a target job, learn what open jobs OF THE CV'S SECTOR ask for (a doctor gets medical skills).
    const { sectors } = await this.jobs.studentSectors(scope.cvVersionId, scope.profileField ?? null);
    const [requirements, assessed, canAssess, progress] = await Promise.all([
      jobId ? this.jobs.openJobSkillRequirements(jobId) : this.jobs.openJobSkillRequirements(undefined, sectors),
      this.assessments.currentAssessed(studentId, scope.since),
      this.assessments.availability(),
      this.currentProgress(studentId, scope.since),
    ]);
    const items = planRoadmap(requirements, (skillId) => {
      const fact = scope.skills.get(skillId);
      return {
        level: resolveSkillLevel(fact, assessed.get(skillId)),
        inCv: fact !== undefined,
        progress: progress.get(skillId) ?? 'NOT_STARTED',
        assessable: canAssess(skillId),
      };
    });
    const count = (pick: (i: RoadmapItem) => boolean) => items.filter(pick).length;
    const learning = items.filter((i) => i.weekTo !== null);
    return {
      title: job ? `Lộ trình cho ${job.title}` : sectors.length
        ? `Lộ trình theo việc làm ngành ${sectors.join(', ')}` : 'Lộ trình theo các việc làm đang mở',
      jobId: job ? jobId : null,
      /** Sector(s) the targets are drawn from when no job is chosen (ADR-0008); empty = the CV shows no sector yet. */
      sectors: job ? [] : sectors,
      hasCv: scope.cvVersionId !== null,
      cvVersionId: scope.cvVersionId,
      /** How many open jobs the targets are drawn from. */
      jobCount: new Set(requirements.map((r) => r.jobId)).size,
      summary: {
        needsAssessment: count((i) => i.state === 'NEEDS_ASSESSMENT'),
        toLearn: count((i) => i.state === 'TO_LEARN'),
        achieved: count((i) => i.state === 'ACHIEVED'),
        inProgress: count((i) => i.state !== 'ACHIEVED' && i.progress === 'IN_PROGRESS'),
        ready: count((i) => i.state !== 'ACHIEVED' && i.progress === 'READY'),
      },
      totalWeeks: learning.length ? Math.max(...learning.map((i) => i.weekTo ?? 0)) : 0,
      items: items.map((i) => ({ ...i, reason: guidanceFor(i) })),
    };
  }

  /** The student's own progress; it never changes a level. */
  async setProgress(studentId: string, skillId: number, status: LearningStatus) {
    if (!(await this.skills.isActive(skillId))) throw new NotFoundException('Unknown skill');
    const existing = await this.progress.findOneBy({ studentId, skillId });
    const scope = await this.scope.current(studentId);
    // A start time from an earlier CV does not carry over.
    const carried = existing?.startedAt && scope.since && existing.startedAt >= scope.since ? existing.startedAt : null;
    await this.progress.save(this.progress.create({
      studentId, skillId, status, startedAt: status === 'NOT_STARTED' ? null : carried ?? new Date(),
    }));
    return { skillId, status };
  }

  /**
   * Shared AI plan for a skill and target level, generated once and reused. Generation runs in the background
   * (CV_PIPELINE_PLAN P3): until it is stored the answer is `PREPARING` and the client asks again.
   */
  async learningPlan(skillId: number, targetLevel: number) {
    const cached = await this.plans.findOneBy({ skillId, targetLevel });
    if (cached) return this.planView(cached);
    const skill = await this.skills.findActive(skillId);
    if (!skill) throw new NotFoundException('Unknown skill');
    const state = await this.aiJobs.request('LEARNING_PLAN', `${skillId}:${targetLevel}`, 'learning.plan.requested',
      { skillId, targetLevel, skillName: skill.canonicalName, category: skill.category });
    if (state.status === 'FAILED') throw new ServiceUnavailableException(state.error);
    return state;
  }

  /** Event `learning.plan.generated`. A plan stored meanwhile (duplicate key) wins. */
  async onPlanGenerated(e: { jobId: string; skillId: number; targetLevel: number; plan: LearningPlanContent; model: string }) {
    if (!(await this.plans.findOneBy({ skillId: e.skillId, targetLevel: e.targetLevel }))) {
      try {
        await this.plans.save(this.plans.create({
          skillId: e.skillId, targetLevel: e.targetLevel, content: e.plan, generatedBy: e.model.slice(0, 80),
        }));
      } catch (err) {
        if (!isDuplicateKey(err)) throw err;
      }
    }
    await this.aiJobs.complete(e.jobId);
  }

  private planView(p: SkillLearningPlan) {
    return { skillId: p.skillId, targetLevel: p.targetLevel, ...p.content, generatedBy: p.generatedBy, aiGenerated: true };
  }

  /** Progress saved since the current CV; older rows belong to an earlier CV and read as NOT_STARTED. */
  private async currentProgress(studentId: string, since: Date | null): Promise<Map<number, LearningStatus>> {
    if (!since) return new Map();
    const rows = await this.progress.findBy({ studentId });
    return new Map(rows.filter((r) => r.updatedAt >= since).map((r) => [r.skillId, r.status]));
  }
}
