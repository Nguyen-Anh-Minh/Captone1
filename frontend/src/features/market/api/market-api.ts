import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** Shapes of GET /market/trends, /market/forecast, /market/for-me (Core MarketModule → AI market_trends). */
export type TrendLabel = 'RISING' | 'DECLINING' | 'STABLE' | 'INSUFFICIENT';
export interface TrendPoint { period: string; share: number; postings: number; total: number }
export interface TrendRow {
  skill: string; sector: string | null; inDictionary: boolean; label: TrendLabel; mentions: number; periods: number;
  series: TrendPoint[]; previousShare?: number; recentShare?: number; relativeChange?: number; pValue?: number;
}
export interface MarketDataset {
  code: string; name: string; kind: 'POSTINGS' | 'SIGNALS'; sourceUrl: string | null; license: string | null;
  periodStart: string | null; periodEnd: string | null; rows: number | null;
  /** s43: SHA-256 of the exact file imported, so anyone can check it is the published file (null before the link run). */
  sha256?: string | null;
}
export interface Trends {
  method: string; granularity: 'week' | 'month'; periods: string[]; periodTotals: { period: string; postings: number }[];
  thresholds: { minPeriodPostings: number; minSkillMentions: number; relativeChange: number; pValue: number };
  top: TrendRow[]; rising: TrendRow[]; declining: TrendRow[]; emerging: TrendRow[]; insufficient: number; skills: number;
  datasets: MarketDataset[];
  /** The only sector with dated postings (unmapped terms are counted there only). */
  datedSector?: string;
}
export interface ForecastPoint { period: string; share: number; low: number; high: number }
export type Forecast =
  | { status: 'OK'; granularity: 'week' | 'month'; horizon: number; history: { period: string; share: number }[]; points: ForecastPoint[];
      slopePerMonth: number; r2: number; periods: number; mentions: number; direction: 'UP' | 'DOWN' | 'FLAT';
      confidence: 'HIGH' | 'MEDIUM' | 'LOW'; signals: string[]; uncertainty: string }
  | { status: 'INSUFFICIENT'; reason: string; periods: number; mentions: number };
export interface ForMe {
  sector: string | null; granularity: 'week' | 'month'; periods: string[]; datasets: MarketDataset[];
  suggestions: (TrendRow & { forecast: Forecast | null })[]; inDemandYouHave: TrendRow[]; label: string;
}

export const marketKeys = {
  trends: (sector: string) => ['market', 'trends', sector] as const,
  forecast: (skills: string) => ['market', 'forecast', skills] as const,
  forMe: (sector: string) => ['market', 'for-me', sector] as const,
};

export function useMarketTrends(sector: string) {
  return useQuery({
    queryKey: marketKeys.trends(sector),
    queryFn: () => apiClient<Trends>(`/market/trends?limit=15${sector ? `&sector=${encodeURIComponent(sector)}` : ''}`),
    staleTime: 10 * 60_000,
  });
}

export function useSkillForecast(skills: string[]) {
  const key = skills.join(',');
  return useQuery({
    queryKey: marketKeys.forecast(key),
    queryFn: () => apiClient<{ forecasts: Record<string, Forecast> }>(`/market/forecast?horizon=3&skills=${encodeURIComponent(key)}`),
    enabled: skills.length > 0,
    staleTime: 10 * 60_000,
  });
}

/** Suggestions for the sector chosen on the page ('' = the candidate's own sector). */
export function useMarketForMe(enabled: boolean, sector: string) {
  return useQuery({
    queryKey: marketKeys.forMe(sector),
    queryFn: () => apiClient<ForMe>(`/market/for-me${sector ? `?sector=${encodeURIComponent(sector)}` : ''}`),
    enabled, staleTime: 10 * 60_000,
  });
}
