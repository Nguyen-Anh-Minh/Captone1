import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { PreferenceFit } from '@/components/sc/preference-fit';
import type { Page } from '@/types/api';
import type { ApplyCvOption, HomeSummary, JobDetail, JobQuery, JobSummary, MatchResult, ParseStatus, SkillGap } from '../types';
import type { MatchExplanation } from '@/types/match';

export const jobKeys = {
  all: ['jobs'] as const,
  list: (query: JobQuery) => ['jobs', 'list', query] as const,
  detail: (id: string) => ['jobs', 'detail', id] as const,
  home: ['jobs', 'home-summary'] as const,
  bookmarks: ['jobs', 'bookmarks'] as const,
  /** Under `bookmarks`, so saving / un-saving refreshes both. */
  savedJobs: ['jobs', 'bookmarks', 'full'] as const,
  cvOptions: ['jobs', 'cv-options'] as const,
  match: (cvVersionId: string, jobId: string) => ['jobs', 'match', cvVersionId, jobId] as const,
  recommended: ['jobs', 'recommended'] as const,
  suggest: (q: string) => ['jobs', 'suggest', q] as const,
  discover: ['jobs', 'discover'] as const,
  /** Same cache entry as the roadmap page (features/roadmap roadmapKeys.mine(null)), so both refresh together. */
  gaps: ['roadmap', 'me', 'ALL'] as const,
  applications: ['applications', 'me'] as const,
};

function toParams(query: JobQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  return params;
}

/** GET /jobs with every Core filter (keyword, field, location, type, salary, company, sort, paging). */
export function useJobs(query: JobQuery) {
  return useQuery({
    queryKey: jobKeys.list(query),
    queryFn: () => apiClient<Page<JobSummary>>(`/jobs?${toParams(query)}`),
    placeholderData: keepPreviousData,
  });
}

export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: () => apiClient<JobDetail>(`/jobs/${id}`),
    enabled: Boolean(id),
  });
}

/** Trang chủ: số việc làm theo ngành + công ty TOP (GET /home/summary). */
export function useHomeSummary() {
  return useQuery({ queryKey: jobKeys.home, queryFn: () => apiClient<HomeSummary>('/home/summary') });
}

/** Ids of the student's saved jobs (GET /students/me/bookmarks). */
export function useBookmarkIds(enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.bookmarks,
    queryFn: async () => (await apiClient<{ id: string }[]>('/students/me/bookmarks')).map((j) => j.id),
    enabled,
  });
}

/** A saved job (GET /students/me/bookmarks): the job, its status (a closed job stays listed) and when it was saved. */
export interface SavedJob extends JobSummary { status: string; expiresAt?: string | null; savedAt: string | null }

/** The student's saved jobs, newest save first ("Việc đã lưu"). */
export function useSavedJobs(enabled = true) {
  return useQuery({
    queryKey: jobKeys.savedJobs,
    queryFn: () => apiClient<SavedJob[]>('/students/me/bookmarks'),
    enabled,
  });
}

export function useToggleBookmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, saved }: { jobId: string; saved: boolean }) =>
      apiClient<void>(`/jobs/${jobId}/bookmark`, { method: saved ? 'DELETE' : 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: jobKeys.bookmarks }),
  });
}

interface CvWithVersions {
  name: string;
  versions?: { id: string; versionNo: number; parseStatus: ParseStatus; createdAt?: string }[];
}

/** The student's CV versions, newest first (GET /cvs) — used to apply and to compute the match. */
export function useCvOptions(enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.cvOptions,
    enabled,
    queryFn: async (): Promise<ApplyCvOption[]> => {
      const cvs = await apiClient<CvWithVersions[]>('/cvs');
      return cvs
        .flatMap((cv) =>
          (cv.versions ?? []).map((v) => ({
            versionId: v.id,
            label: `${cv.name} · bản ${v.versionNo}`,
            parseStatus: v.parseStatus,
            createdAt: v.createdAt ?? null,
          })),
        )
        .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    },
  });
}

/**
 * Applied job ids, from the student's applications (GET /applications/me). The cache entry is shared with the
 * "Đơn ứng tuyển" page (features/applications, same key), so it must hold the same raw list: the ids are derived
 * with `select`. Caching the ids themselves under that key made the applications page crash after visiting a job.
 */
export function useAppliedJobIds(enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.applications,
    queryFn: () => apiClient<{ jobId: string }[]>('/applications/me'),
    select: (applications) => applications.map((application) => application.jobId),
    enabled,
  });
}

/** Match của 1 CV version với tin (GET /match). Chỉ gọi khi đã có CV version. */
export function useMatch(cvVersionId: string | undefined, jobId: string) {
  return useQuery({
    queryKey: jobKeys.match(cvVersionId ?? '', jobId),
    queryFn: () => apiClient<MatchResult>(`/match?cvVersionId=${cvVersionId}&jobId=${jobId}`),
    enabled: Boolean(cvVersionId && jobId),
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' ? 5000 : false),
  });
}

export type MatchFeedbackRating = 'TOO_HIGH' | 'ABOUT_RIGHT' | 'TOO_LOW';
export interface MatchFeedback { jobId: string; rating: MatchFeedbackRating; note: string | null; updatedAt: string }

/** The student's feedback on the score of their current CV for this job (TC-JB-11), or null. */
export function useMatchFeedback(jobId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['match', 'feedback', jobId] as const,
    queryFn: async () => (await apiClient<{ feedback: MatchFeedback | null }>(`/match/feedback?jobId=${jobId}`)).feedback,
    enabled,
  });
}

export function useSendMatchFeedback(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: MatchFeedbackRating; note?: string }) =>
      apiClient<MatchFeedback>('/match/feedback', { method: 'POST', body: JSON.stringify({ jobId, ...body }) }),
    onSuccess: (f) => queryClient.setQueryData(['match', 'feedback', jobId], f),
  });
}

export function useApply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { jobId: string; cvVersionId: string; coverLetter?: string }) =>
      apiClient<{ id: string }>('/applications', { method: 'POST', body: JSON.stringify(body) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: jobKeys.applications }),
  });
}

interface RoadmapLite {
  items: { skillName: string; state: 'NEEDS_ASSESSMENT' | 'TO_LEARN' | 'ACHIEVED'; progress: 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' }[];
}

/** Learning progress only (not a level): READY = learned, waiting for a re-assessment. */
const GAP_PROGRESS = { NOT_STARTED: 0, IN_PROGRESS: 50, READY: 90 } as const;

/** Kỹ năng còn thiếu của sinh viên, lấy từ lộ trình học (BE-1: GET /students/me/roadmap). */
export function useSkillGaps(enabled: boolean, limit = 4) {
  return useQuery({
    queryKey: jobKeys.gaps,
    enabled,
    retry: false,
    queryFn: () => apiClient<RoadmapLite>('/students/me/roadmap'),
    select: (roadmap): SkillGap[] => roadmap.items
      .filter((i) => i.state === 'TO_LEARN')
      .slice(0, limit)
      .map((i) => ({ skillName: i.skillName, progress: GAP_PROGRESS[i.progress] })),
  });
}

/** Item of GET /match/recommended: an open job ranked by OKF for the student's current CV. */
export interface RecommendedJob extends Partial<MatchExplanation> {
  job: {
    id: string; title: string; companyName: string; status: string; location?: string; isRemote?: boolean; field?: string;
    /** Added 2026-12-06 (full card for the gold "phù hợp CV" jobs); absent on an older Core. */
    salaryMin?: number | null; salaryMax?: number | null; jobType?: JobSummary['jobType']; publishedAt?: string | null;
    companyId?: string; companyLogoUrl?: string | null;
    /** Migration 0040: DATASET = real posting from a public dataset (shown with its source, no application on SCIP). */
    origin?: 'PLATFORM' | 'DATASET'; sourceName?: string | null; sourceUrl?: string | null;
    /** s43: application deadline (see JobSummary.expiresAt). */
    expiresAt?: string | null;
  };
  /** What the student wants vs the job; never part of the score. */
  preferenceFit?: PreferenceFit | null;
  score: number;
  confidence: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  okfVersion: string;
}

/** Same-domain job outside the top list ("Cùng lĩnh vực, cần học thêm"); score is its normal OKF score. */
export interface AdjacentJob extends RecommendedJob {
  sharedDomains: string[];
  missingRequired: string[];
}

/** GET /match/recommended. `sectors` = ngành của CV (ADR-0008); rỗng = CV chưa cho thấy ngành nào. */
export interface RecommendedResponse {
  cvVersionId: string | null;
  items: RecommendedJob[];
  adjacent?: AdjacentJob[];
  sectors?: string[];
  /** CV = suy ra từ kỹ năng trong CV; PROFILE = CV không có kỹ năng chuyên ngành nên dùng "Lĩnh vực" trong hồ sơ. */
  sectorSource?: 'CV' | 'PROFILE' | null;
}

/** Minimal view of GET /cvs (same cache entry as features/cvs useMyCvs: ['cvs','list'], same raw shape). */
type CvVersionsLite = { versions?: { id: string; versionNo: number; parseStatus: string }[] }[];
const newestVersion = (cvs: CvVersionsLite | undefined) =>
  (cvs ?? []).flatMap((c) => c.versions ?? []).sort((a, b) => b.versionNo - a.versionNo)[0] ?? null;
const cvBusy = (cvs: CvVersionsLite | undefined) => ['UPLOADED', 'PARSING'].includes(newestVersion(cvs)?.parseStatus ?? '');

/**
 * Recommended jobs follow the student's CURRENT CV: the cache key holds the newest parsed CV version, so a new or
 * deleted CV loads fresh results at once (no F5). Matches are computed in the background after parsing, so while the
 * answer is for an older version, or has no items yet although the CV shows a sector, it is fetched again every 5 s
 * (at most ~2.5 minutes).
 */
export function useRecommendedJobs(enabled: boolean) {
  const cvs = useQuery({
    queryKey: ['cvs', 'list'],
    queryFn: () => apiClient<CvVersionsLite>('/cvs'),
    enabled,
    refetchInterval: (q) => (cvBusy(q.state.data) ? 5000 : false),
  });
  const latest = newestVersion(cvs.data);
  const parsedId = latest?.parseStatus === 'PARSED' ? latest.id : null;
  return useQuery({
    queryKey: [...jobKeys.recommended, parsedId ?? 'none'],
    queryFn: () => apiClient<RecommendedResponse>('/match/recommended'),
    enabled: enabled && !cvs.isPending,
    staleTime: 5 * 60_000,
    refetchInterval: (q) => {
      const d = q.state.data;
      if (!d || q.state.dataUpdateCount >= 30) return false;
      const stale = parsedId !== null && d.cvVersionId !== parsedId;
      const computing = d.cvVersionId !== null && d.items.length === 0 && (d.sectors?.length ?? 0) > 0;
      return stale || computing ? 5000 : false;
    },
  });
}

/** Recommended jobs that count as "phù hợp CV" (gold star): scored with enough data, keyed by job id. */
export function featuredJobs(items: RecommendedJob[] | undefined): Map<string, RecommendedJob> {
  return new Map((items ?? []).filter((r) => r.dataSufficiency !== 'INSUFFICIENT').map((r) => [r.job.id, r]));
}

/** A recommended job as a list card (JobSummary); null when an older Core sent too few fields. */
export function recommendedAsSummary(r: RecommendedJob): JobSummary | null {
  const j = r.job;
  if (!j.jobType) return null;
  return {
    id: j.id, title: j.title, jobType: j.jobType, field: j.field ?? '', location: j.location ?? '', isRemote: j.isRemote ?? false,
    salaryMin: j.salaryMin ?? null, salaryMax: j.salaryMax ?? null, publishedAt: j.publishedAt ?? null,
    company: { id: j.companyId ?? '', name: j.companyName, logoUrl: j.companyLogoUrl ?? null },
    origin: j.origin ?? 'PLATFORM', sourceName: j.sourceName ?? null, sourceUrl: j.sourceUrl ?? null, expiresAt: j.expiresAt ?? null,
  };
}


export interface SearchSuggestions {
  query: string;
  skills: { id: number; name: string; openJobs: number; related: string[] }[];
  jobs: { id: string; title: string; company: string; location: string | null }[];
  companies: { id: string; name: string; openJobs: number }[];
  careers: { id: number; name: string; industry: string; skills: string[] }[];
  related: string[];
}

/** Suggestions under the search box (GET /search/suggest): skills + ontology neighbours, open jobs, companies, roles. */
export function useSearchSuggest(q: string) {
  return useQuery({
    queryKey: jobKeys.suggest(q),
    queryFn: () => apiClient<SearchSuggestions>(`/search/suggest?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 1,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export interface SearchDiscover {
  keywords: { term: string; openJobs: number; kind: 'SKILL' | 'FIELD' }[];
  jobs: { id: string; title: string; company: string; location: string | null; salaryMin: number | null; salaryMax: number | null }[];
}

/** Search box focused, nothing typed yet (GET /search/discover): popular keywords and newest open postings. */
export function useSearchDiscover(enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.discover,
    queryFn: () => apiClient<SearchDiscover>('/search/discover'),
    enabled,
    staleTime: 5 * 60_000,
  });
}
