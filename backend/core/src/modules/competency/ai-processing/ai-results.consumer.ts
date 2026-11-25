import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { MessagingService } from '../../../infrastructure/messaging/messaging.service';
import { CvsService } from '../../cvs/cvs.service';
import { AiJobsService } from './ai-jobs.service';
import { AssessmentService, GeneratedQuestion } from '../assessments/assessment.service';
import { CompetencyService } from '../roadmap/competency.service';
import { LearningPlanContent } from '../entities/learning.entity';

/** New CV skills whose question bank is generated ahead of the first attempt (0 turns pre-warm off). */
const prewarmLimit = () => {
  const n = Number(process.env.ASSESSMENT_PREWARM_LIMIT ?? 3);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

/**
 * Results of background LLM jobs (CV_PIPELINE_PLAN P3) and bank pre-warm on `cv.parsed`. The AI Service never
 * writes Core tables (ADR-05): it publishes the result, Core stores it here.
 */
@Injectable()
export class AiResultsConsumer implements OnApplicationBootstrap {
  private readonly log = new Logger(AiResultsConsumer.name);

  constructor(
    private readonly messaging: MessagingService,
    private readonly assessments: AssessmentService,
    private readonly competency: CompetencyService,
    private readonly aiJobs: AiJobsService,
    private readonly cvs: CvsService,
  ) {}

  onApplicationBootstrap() {
    const subscribe = async () => {
      await this.messaging.subscribe('core.assessment-bank-generated', 'assessment.bank.generated',
        (e) => this.assessments.onBankGenerated(e as { jobId: string; skillId: number; model: string; questions: GeneratedQuestion[] }));
      await this.messaging.subscribe('core.learning-plan-generated', 'learning.plan.generated',
        (e) => this.competency.onPlanGenerated(e as { jobId: string; skillId: number; targetLevel: number; plan: LearningPlanContent; model: string }));
      await this.messaging.subscribe('core.ai-job-failed', 'ai.job.failed',
        (e) => this.aiJobs.fail(String(e.jobId), String(e.reason ?? 'AI chưa tạo được nội dung này.')));
      await this.messaging.subscribe('core.cv-parsed-prewarm', 'cv.parsed',
        (e) => this.prewarm(e as { cvVersionId: string; status: string }));
    };
    const attempt = () => subscribe().catch(() => setTimeout(attempt, 5000));
    attempt();
  }

  async prewarm(e: { cvVersionId: string; status: string }) {
    const limit = prewarmLimit();
    if (e.status !== 'PARSED' || !limit) return;
    const skillIds = await this.cvs.parsedSkillIds(e.cvVersionId);
    const requested = await this.assessments.prewarmBanks(skillIds, limit);
    if (requested) this.log.log(`Pre-warming ${requested} question bank(s) for a new CV`);
  }
}
