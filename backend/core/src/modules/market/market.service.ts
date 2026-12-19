import { Injectable } from '@nestjs/common';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { CvsService } from '../cvs/cvs.service';

interface TrendRow {
  skill: string; sector: string | null; inDictionary: boolean; label: string; relativeChange?: number; recentShare?: number;
  series: { period: string; share: number; postings: number; total: number }[];
}
interface TrendsAnswer { granularity: string; periods: string[]; top: TrendRow[]; rising: TrendRow[]; declining: TrendRow[]; emerging: TrendRow[]; datasets: unknown[] }

/**
 * OBJ-09 Trend Intelligence and OBJ-10 Future Skill Demand (migration 0040). Statistics are computed by the AI Service
 * over real dated postings; this service adds the candidate's own view: rising skills of their sector they do not
 * have yet, each with its forecast. Decision support only: the page says where the numbers come from.
 */
@Injectable()
export class MarketService {
  constructor(
    private readonly ai: AiClient,
    private readonly profiles: ProfileService,
    private readonly jobs: JobsService,
    private readonly cvs: CvsService,
  ) {}

  trends(sector?: string, limit = 15) {
    const qs = new URLSearchParams({ limit: String(limit), ...(sector ? { sector } : {}) });
    return this.ai.get<TrendsAnswer>(`/internal/ai/market/trends?${qs}`, 15_000);
  }

  forecast(skills: string[], horizon = 3) {
    const qs = new URLSearchParams({ skills: skills.slice(0, 10).join(','), horizon: String(horizon) });
    return this.ai.get<Record<string, unknown>>(`/internal/ai/market/forecast?${qs}`, 15_000);
  }

  /**
   * Rising skills not on the candidate's profile, with a forecast: in the sector chosen on the page, or else the
   * candidate's own sector (from their CV). The page shows the sector the suggestions were computed for.
   */
  async forMe(userId: string, chosenSector?: string) {
    const profile = await this.profiles.get(userId);
    const cvVersionId = profile.cvSourceVersionId ?? await this.cvs.latestParsedVersionId(userId);
    const { sectors } = await this.jobs.studentSectors(cvVersionId, profile.field ?? null);
    const have = new Set(profile.skills.map((s) => s.name.toLowerCase()));
    const sector = chosenSector || sectors[0];
    const t = await this.trends(sector, 30);
    const learn = t.rising.filter((r) => !have.has(r.skill.toLowerCase())).slice(0, 5);
    const strong = t.top.filter((r) => have.has(r.skill.toLowerCase())).slice(0, 5);
    const fc = learn.length ? await this.forecast(learn.map((r) => r.skill)) : { forecasts: {} };
    return {
      sector: sector ?? null, granularity: t.granularity, periods: t.periods, datasets: t.datasets,
      suggestions: learn.map((r) => ({ ...r, forecast: (fc as { forecasts: Record<string, unknown> }).forecasts[r.skill] ?? null })),
      inDemandYouHave: strong,
      label: 'Thống kê từ tin tuyển dụng thật - hỗ trợ quyết định, không phải lời khuyên chắc chắn',
    };
  }
}
