import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { enqueueEvent } from '../../../infrastructure/messaging/outbox';
import { jobDecision } from '../domain/ai-job-policy';
import { AiJob, AiJobType } from '../entities/ai-job.entity';

/** What a caller gets back while the AI Service works: wait (poll again) or the reason of a recent failure. */
export type JobState = { status: 'PREPARING'; jobId: string } | { status: 'FAILED'; error: string };

/**
 * Background LLM jobs (CV_PIPELINE_PLAN P3): the request is an outbox event written in the same transaction as
 * the job row; the AI Service answers with `<thing>.generated` or `ai.job.failed`.
 */
@Injectable()
export class AiJobsService {
  constructor(private readonly ds: DataSource, @InjectRepository(AiJob) private readonly jobs: Repository<AiJob>) {}

  async request(type: AiJobType, refKey: string, eventType: string, payload: Record<string, unknown>,
    requestedBy: string | null = null): Promise<JobState> {
    const latest = await this.jobs.findOne({ where: { type, refKey }, order: { createdAt: 'DESC' } });
    const decision = jobDecision(latest);
    if (decision === 'WAIT') return { status: 'PREPARING', jobId: latest!.id };
    if (decision === 'REPORT_FAILURE') return { status: 'FAILED', error: latest!.error ?? 'AI chưa tạo được nội dung này.' };
    const id = randomUUID();
    await this.ds.transaction(async (em) => {
      if (latest?.status === 'PENDING') await em.getRepository(AiJob).update(latest.id, { status: 'FAILED', error: 'Quá thời gian chờ' });
      await em.getRepository(AiJob).insert({ id, type, refKey, status: 'PENDING', error: null, requestedBy });
      await enqueueEvent(em, eventType, { jobId: id, ...payload });
    });
    return { status: 'PREPARING', jobId: id };
  }

  /** Whether a job is still waiting for its result (pre-warm skips those). */
  async isPending(type: AiJobType, refKey: string) {
    const latest = await this.jobs.findOne({ where: { type, refKey }, order: { createdAt: 'DESC' } });
    return jobDecision(latest) === 'WAIT';
  }

  async complete(jobId: string) {
    await this.jobs.update({ id: jobId }, { status: 'DONE', error: null });
  }

  async fail(jobId: string, reason: string) {
    await this.jobs.update({ id: jobId, status: 'PENDING' }, { status: 'FAILED', error: reason.slice(0, 300) });
  }
}
