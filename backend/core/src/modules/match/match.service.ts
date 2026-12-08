import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { type AiMatchSummary, matchExplanation } from '../../infrastructure/ai-client/match-summary';
import { CvsService } from '../cvs/cvs.service';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { SkillsService } from '../skills/skills.service';
import { preferenceFit } from './domain/preference-fit';
import { MatchResult } from './entities/match-result.entity';

interface AiRecommendation extends AiMatchSummary { jobId: string }

/** Same-domain job outside the top list (AI app/services/adjacent.py): its OKF score is unchanged. */
interface AiAdjacent extends AiRecommendation { sharedDomains: string[]; missingRequired: string[] }
type AiRecommendResponse = { results: AiRecommendation[]; adjacent?: AiAdjacent[] };

/**
 * TC-PERF-LOAD-001 (06/12): under 50 concurrent users the same few students asked /internal/ai/recommend many times at
 * once; each call reads ~100 jobs, the AI DB pool saturated and requests hit the 30 s timeout. The AI answer is now
 * shared for RECOMMEND_TTL_MS per (CV version, sectors): concurrent calls wait for one computation, later calls reuse
 * it. A new CV is a new version id (new key); a job edit or a new assessment shows up at the latest after the TTL.
 */
export const RECOMMEND_TTL_MS = 60_000;
const RECOMMEND_CACHE_MAX = 2_000;

@Injectable()
export class MatchService {
  private readonly recommendCache = new Map<string, { at: number; value: Promise<AiRecommendResponse> }>();
  /** Clock, replaceable in tests. */
  now: () => number = Date.now;

  constructor(
    private readonly ai: AiClient,
    private readonly cvs: CvsService,
    @InjectRepository(MatchResult) private readonly results: Repository<MatchResult>,
    private readonly jobs: JobsService,
    private readonly profiles: ProfileService,
    private readonly skills: SkillsService,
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
    const res = await this.sharedRecommend(cvVersionId, sectors);
    const near = res.adjacent ?? [];
    const jobs = await this.jobs.findPublicSummaries([...res.results, ...near].map((r) => r.jobId));
    const wanted = { location: profile.location ?? null, field: profile.field ?? null, salaryMin: profile.desiredSalaryMin ?? null };
    const toItem = (r: AiRecommendation) => ({
      job: jobs.get(r.jobId),
      // Shown next to the score, never mixed into it (OKF is professional fit only).
      preferenceFit: preferenceFit(wanted, jobs.get(r.jobId)!),
      score: r.displayScore ?? Math.round((r.okfScore ?? 0) * 100), confidence: r.confidence,
      matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, okfVersion: r.okfVersion,
      ...matchExplanation(r),
    });
    const items = res.results.filter((r) => jobs.has(r.jobId)).map(toItem);
    const adjacent = near.filter((r) => jobs.has(r.jobId))
      .map((r) => ({ ...toItem(r), sharedDomains: r.sharedDomains, missingRequired: r.missingRequired }));
    return { cvVersionId, items, adjacent, sectors, sectorSource, label: 'Gợi ý của AI — chỉ để tham khảo.' };
  }

  /** One AI computation per (CV version, sectors) at a time and for RECOMMEND_TTL_MS; a failed call is not kept. */
  private sharedRecommend(cvVersionId: string, sectors: string[]): Promise<AiRecommendResponse> {
    const key = `${cvVersionId}|${sectors.join('\u0001')}`;
    const now = this.now();
    const hit = this.recommendCache.get(key);
    if (hit && now - hit.at < RECOMMEND_TTL_MS) return hit.value;
    if (this.recommendCache.size >= RECOMMEND_CACHE_MAX) {
      for (const [k, v] of this.recommendCache) if (now - v.at >= RECOMMEND_TTL_MS) this.recommendCache.delete(k);
      if (this.recommendCache.size >= RECOMMEND_CACHE_MAX) this.recommendCache.clear();
    }
    const value = this.ai.post<AiRecommendResponse>('/internal/ai/recommend', { cvVersionId, limit: 10, sectors }, 30_000);
    const entry = { at: now, value };
    this.recommendCache.set(key, entry);
    value.catch(() => { if (this.recommendCache.get(key) === entry) this.recommendCache.delete(key); });
    return value;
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
    const [result, profile, jobs] = await Promise.all([
      this.ai.post<Record<string, unknown>>('/internal/ai/match', { cvVersionId, jobId, userId: studentId }),
      this.profiles.get(studentId),
      this.jobs.findPublicSummaries([jobId]),
    ]);
    const job = jobs.get(jobId);
    const fit = job ? preferenceFit({ location: profile.location ?? null, field: profile.field ?? null, salaryMin: profile.desiredSalaryMin ?? null }, job) : null;
    return { ...result, preferenceFit: fit, label: 'Gợi ý của AI — chỉ để tham khảo.' };
  }

  /**
   * Career What-If Simulator (MASTER PROMPT §15): the student's CURRENT analysed CV + up to 10 skills they plan to
   * learn, scored by the same OKF engine against one job. The AI Service works on a copy and stores nothing; this
   * method writes nothing either. HR never sees it (no row, no event). Skills are dictionary ids, so a simulation
   * cannot invent a certificate or a verified level.
   */
  async simulate(studentId: string, jobId: string, skillIds: number[]) {
    const unique = [...new Set(skillIds)];
    if (!unique.length || unique.length > 10) throw new BadRequestException('Chọn từ 1 đến 10 kỹ năng để mô phỏng.');
    const profile = await this.profiles.get(studentId);
    const cvVersionId = profile.cvSourceVersionId ?? await this.cvs.latestParsedVersionId(studentId);
    if (!cvVersionId) return { status: 'NO_CV', hypothetical: true };
    const skills = await this.skills.findActiveMany(unique);
    if (skills.length !== unique.length) throw new BadRequestException('Có kỹ năng không tồn tại trong danh mục.');
    const job = (await this.jobs.findPublicSummaries([jobId])).get(jobId);
    if (!job || job.status !== 'PUBLISHED') throw new NotFoundException('Không tìm thấy tin tuyển dụng đang mở');
    const res = await this.ai.post<Record<string, unknown>>('/internal/ai/simulate', {
      cvVersionId, jobId, addSkills: skills.map((s) => ({ name: s.canonicalName, sector: s.sector })),
    }, 20_000);
    return { ...res, job, cvVersionId, label: 'Kết quả giả định - không phải điểm phù hợp chính thức' };
  }

  /** Latest successful OKF display score, or null when not computed yet (HR-06 sorting snapshot). */
  async latestScore(cvVersionId: string, jobId: string): Promise<number | null> {
    const match = await this.results.findOne({
      where: { cvVersionId, jobId, status: 'SUCCESS' }, order: { computedAt: 'DESC' },
    });
    return match?.displayScore ?? null;
  }
}
