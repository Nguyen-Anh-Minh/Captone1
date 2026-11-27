import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { type AiMatchSummary, matchExplanation } from '../../infrastructure/ai-client/match-summary';
import { CvsService } from '../cvs/cvs.service';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { MatchResult } from './entities/match-result.entity';

interface AiRecommendation extends AiMatchSummary { jobId: string }

/** Same-domain job outside the top list (AI app/services/adjacent.py): its OKF score is unchanged. */
interface AiAdjacent extends AiRecommendation { sharedDomains: string[]; missingRequired: string[] }

@Injectable()
export class MatchService {
  constructor(
    private readonly ai: AiClient,
    private readonly cvs: CvsService,
    @InjectRepository(MatchResult) private readonly results: Repository<MatchResult>,
    private readonly jobs: JobsService,
    private readonly profiles: ProfileService,
  ) {}

  /**
   * Open jobs ranked by OKF for the student's current CV (the one the profile was synced from).
   * `cvVersionId: null` = no analysed CV yet; the page then asks the student to upload one.
   */
  async recommended(studentId: string) {
    // The profile points at the synced CV; right after parsing (or if the sync event is retrying) fall back to the
    // newest parsed version so the student is not told to upload a CV they already uploaded.
    const profile = await this.profiles.get(studentId);
    const cvVersionId = profile.cvSourceVersionId ?? await this.cvs.latestParsedVersionId(studentId);
    if (!cvVersionId) return { cvVersionId: null, items: [], adjacent: [], sectors: [], sectorSource: null };
    // ADR-0008: only jobs of the CV's sector(s). No sector at all -> nothing, never jobs of a random sector.
    const { sectors, source: sectorSource } = await this.jobs.studentSectors(cvVersionId, profile.field ?? null);
    if (!sectors.length) return { cvVersionId, items: [], adjacent: [], sectors, sectorSource };
    const res = await this.ai.post<{ results: AiRecommendation[]; adjacent?: AiAdjacent[] }>(
      '/internal/ai/recommend', { cvVersionId, limit: 10, sectors }, 30_000);
    const near = res.adjacent ?? [];
    const jobs = await this.jobs.findPublicSummaries([...res.results, ...near].map((r) => r.jobId));
    const toItem = (r: AiRecommendation) => ({
      job: jobs.get(r.jobId), score: r.displayScore ?? Math.round((r.okfScore ?? 0) * 100), confidence: r.confidence,
      matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, okfVersion: r.okfVersion,
      ...matchExplanation(r),
    });
    const items = res.results.filter((r) => jobs.has(r.jobId)).map(toItem);
    const adjacent = near.filter((r) => jobs.has(r.jobId))
      .map((r) => ({ ...toItem(r), sharedDomains: r.sharedDomains, missingRequired: r.missingRequired }));
    return { cvVersionId, items, adjacent, sectors, sectorSource, label: 'AI recommendation - decision support only' };
  }

  /**
   * ST-11: Core checks ownership and parse status, then asks the AI Service,
   * which serves from Redis or calls OKF through the OKF Adapter (Design §3.4).
   */
  async get(studentId: string, cvVersionId: string, jobId: string) {
    const found = await this.cvs.findVersionWithOwner(cvVersionId, true);
    if (!found) throw new NotFoundException('CV version not found');
    if (found.studentId !== studentId) throw new ForbiddenException();
    const { parseStatus } = found.version;
    if (parseStatus === 'UPLOADED' || parseStatus === 'PARSING') return { status: 'PROCESSING' };
    if (parseStatus === 'FAILED') throw new ConflictException('CV parsing failed; upload the CV again');
    const result = await this.ai.post<Record<string, unknown>>('/internal/ai/match', { cvVersionId, jobId, userId: studentId });
    return { ...result, label: 'AI recommendation - decision support only' };
  }

  /** Latest successful OKF display score, or null when not computed yet (HR-06 sorting snapshot). */
  async latestScore(cvVersionId: string, jobId: string): Promise<number | null> {
    const match = await this.results.findOne({
      where: { cvVersionId, jobId, status: 'SUCCESS' }, order: { computedAt: 'DESC' },
    });
    return match?.displayScore ?? null;
  }
}
