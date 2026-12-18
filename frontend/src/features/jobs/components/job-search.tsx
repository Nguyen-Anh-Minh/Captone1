'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { useBookmarkIds, useHomeSummary, useJobs, useSkillGaps, useToggleBookmark } from '../api/jobs-api';
import type { JobSort, JobSummary, JobType } from '../types';
import { useSessionRole } from '@/hooks/use-session-role';
import { RecommendedJobs } from './recommended-jobs';
import { featuredJobs, recommendedAsSummary, useRecommendedJobs, type RecommendedJob } from '../api/jobs-api';
import { scoreTone } from '@/utils/tone';
import { cn } from '@/utils/cn';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScFab } from '@/components/sc/fab';
import { LoadingSkeleton, SkeletonItem } from '@/components/feedback/states';
import { CandidateTabs } from '@/components/sc/candidate-tabs';
import { JOB_TYPE_LABEL } from '../utils/format';
import { ScJobCard } from './job-card';
import { KeywordSuggest } from './keyword-suggest';

/**
 * Việc làm theo Figma "5. Việc làm" (thanh tìm kiếm nền xanh, thẻ 2 cột, 2 thẻ tóm tắt, nút Trợ lý AI).
 * Trước đó: UI Design Document v1.2, mục 2.1.9:
 * 1. "Việc làm tốt nhất" (h2 1.5rem đậm, màu Primary)
 * 2. Lọc "Lọc theo: Mức lương" + "Xem tất cả" (13px, xám)
 * 3. Job card x6, 2 cột (radius 8px)
 * 4. Thẻ tóm tắt: donut "Độ phù hợp của bạn" 40% "Trung bình" + gợi ý + "Cập nhật hồ sơ"
 * 5. Thẻ kỹ năng còn thiếu: SQL 85%, Python 70%, React 40%, Docker 50% + "Xem lộ trình học"
 * 6. Floating button "Trợ lý AI".
 * Dữ liệu thật: GET /jobs (lọc + sắp xếp + phân trang ở Core), bookmark, kỹ năng thiếu từ lộ trình (BE-1).
 * Bộ lọc nằm trên URL (?q&location&field&companyId&jobType) nên trang chủ / thẻ ngành link thẳng vào được.
 */

const SORT_LABEL: Record<JobSort, string> = {
  newest: 'Mới nhất',
  salary: 'Mức lương cao',
};

const JOB_TYPES: JobType[] = ['INTERNSHIP', 'FRESHER', 'PART_TIME', 'JUNIOR', 'MIDDLE', 'SENIOR'];
const asJobType = (v: string | null): JobType | undefined => JOB_TYPES.find((t) => t === v);

const PAGE_SIZE = 6;

type JobsTab = 'all' | 'match' | 'related';

export function JobSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const searchParams = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const location = searchParams.get('location') ?? '';
  const field = searchParams.get('field') ?? '';
  const sector = searchParams.get('sector') ?? '';
  const companyId = searchParams.get('companyId') ?? '';
  const jobType = asJobType(searchParams.get('jobType'));

  const [sort, setSort] = useState<JobSort>('newest');
  // Tab on the URL (?tab=match|related) so the back button and a shared link keep it; filters stay as they are.
  const tabParam = searchParams.get('tab');
  const tab: JobsTab = tabParam === 'match' || tabParam === 'related' ? tabParam : 'all';
  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs', { scroll: false });
  }
  const setTab = (t: JobsTab) => setParam('tab', t === 'all' ? null : t);
  const active: { key: string; label: string }[] = [
    q && { key: 'q', label: `Từ khoá: ${q}` },
    location && { key: 'location', label: `Địa điểm: ${location}` },
    sector && { key: 'sector', label: `Ngành: ${sector}` },
    field && { key: 'field', label: `Lĩnh vực: ${field}` },
    companyId && { key: 'companyId', label: 'Một công ty' },
    jobType && { key: 'jobType', label: JOB_TYPE_LABEL[jobType] },
  ].filter((x): x is { key: string; label: string } => Boolean(x));
  const [page, setPage] = useState(1);
  const role = useSessionRole();
  const isStudent = role === 'STUDENT';

  const query = useJobs({
    q: q || undefined,
    location: location || undefined,
    field: field || undefined,
    sector: sector || undefined,
    companyId: companyId || undefined,
    jobType,
    sort,
    page,
    size: PAGE_SIZE,
  });
  const bookmarks = useBookmarkIds(isStudent);
  const toggleBookmark = useToggleBookmark();
  const gaps = useSkillGaps(isStudent);
  const home = useHomeSummary();
  const rec = useRecommendedJobs(isStudent);
  const recItems = rec.data?.items ?? [];
  /** Jobs that fit the current CV (scored with enough data): gold card + star wherever they appear in the list. */
  const featured = featuredJobs(recItems);
  const best = recItems[0]?.score ?? null;
  const tiers = {
    strong: recItems.filter((r) => r.score >= 70).length,
    partial: recItems.filter((r) => r.score >= 40 && r.score < 70).length,
    weak: recItems.filter((r) => r.score < 40).length,
  };
  /** How many of the best-matching open jobs ask for each missing skill (from the same OKF results). */
  const demand = new Map<string, number>();
  for (const r of recItems) for (const m of r.missingSkills) demand.set(m, (demand.get(m) ?? 0) + 1);

  useEffect(() => {
    setPage(1);
  }, [q, location, field, sector, companyId, jobType, sort]);

  function toggleFavorite(id: string) {
    if (!isStudent) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const saved = bookmarks.data?.includes(id) ?? false;
    toggleBookmark.mutate(
      { jobId: id, saved },
      {
        onSuccess: () => toast(saved ? 'Đã bỏ lưu việc làm.' : 'Đã lưu việc làm.', 'success'),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  const visible: JobSummary[] = query.data?.items ?? [];
  const serverTotal = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(serverTotal / PAGE_SIZE));
  const heading = q ? `Kết quả cho "${q}"` : sector ? `Việc làm ngành ${sector}` : field ? `Việc làm ngành ${field}` : 'Việc làm tốt nhất';

  /** A suggestion was picked: search it, keeping the other filters. */
  function searchTerm(term: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('q', term);
    params.delete('page');
    router.push(`/jobs?${params.toString()}`);
  }

  function submitSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ['q', 'location'] as const) {
      const value = String(form.get(key) ?? '').trim();
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs');
  }

  return (
    <>
      {/* ===== Thanh tìm kiếm trên nền xanh (Figma 5. Việc làm) ===== */}
      <div className="bg-gradient-to-r from-sc-primary via-sc-bar to-sc-primary">
        <form
          key={`${q}|${location}`}
          onSubmit={submitSearch}
          role="search"
          aria-label="Tìm việc làm"
          className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row"
        >
          <div className="flex h-11 flex-1 items-center gap-3 rounded-[10px] bg-white px-4">
            <Search className="h-[18px] w-[18px] text-sc-primary" strokeWidth={2} aria-hidden="true" />
            <KeywordSuggest defaultValue={q} placeholder="Vị trí, kỹ năng hoặc từ khóa" onPick={searchTerm} />
          </div>
          <label className="flex h-11 items-center gap-3 rounded-[10px] bg-white px-4 md:w-[260px]">
            <MapPin className="h-[18px] w-[18px] text-sc-primary" strokeWidth={2} aria-hidden="true" />
            <span className="sr-only">Địa điểm</span>
            <input name="location" defaultValue={location} placeholder="Địa điểm" className="w-full bg-transparent text-[15px] outline-none placeholder:text-sc-muted" />
          </label>
          <button type="submit" className="h-11 rounded-[10px] bg-sc-surface px-8 text-[15px] font-semibold text-sc-primary transition-colors hover:bg-white">
            Tìm kiếm
          </button>
        </form>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold leading-tight text-sc-primary">{heading}</h1>
            {tab === 'all' && query.isSuccess && (
              <p className="mt-1 text-[14px] text-slate-600">{serverTotal.toLocaleString('vi-VN')} việc làm đang tuyển</p>
            )}
          </div>
          {isStudent && (
            <CandidateTabs
              label="Nhóm việc làm"
              value={tab}
              onChange={setTab}
              tabs={[
                { key: 'all', label: 'Tất cả việc làm' },
                { key: 'match', label: 'Phù hợp với CV', count: rec.data?.cvVersionId ? recItems.length : null },
                { key: 'related', label: 'Cần học thêm', count: rec.data?.cvVersionId ? (rec.data?.adjacent ?? []).length : null },
              ]}
            />
          )}
        </div>

        {tab === 'match' && isStudent && (
          <div className="animate-fade-in">
            <MatchSummary best={best} tiers={tiers} total={recItems.length} gaps={gaps} demand={demand} />
            <RecommendedJobs enabled show="top" />
          </div>
        )}

        {tab === 'related' && isStudent && (
          <div className="animate-fade-in">
            <RecommendedJobs enabled show="adjacent" />
          </div>
        )}

        {tab === 'all' && (
        <div className="animate-fade-in">
        {/* Thanh lọc (cùng bố cục cũ, gom vào một khung): sắp xếp / loại việc / phân trang, rồi một hàng nhóm ngành cuộn ngang. */}
        <div className="mt-5 rounded-2xl bg-white p-3 shadow-subtle ring-1 ring-slate-200 sm:p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative inline-flex h-10 items-center gap-2 rounded-[10px] border border-slate-200 bg-white pl-3.5 pr-9 text-[14px]">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span className="text-slate-500">Sắp xếp</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value === 'salary' ? 'salary' : 'newest')}
              className="cursor-pointer appearance-none bg-transparent pl-1 font-semibold text-slate-800 outline-none"
            >
              {(Object.keys(SORT_LABEL) as JobSort[]).map((k) => (
                <option key={k} value={k}>{SORT_LABEL[k]}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-500" aria-hidden="true" />
          </label>
          <label className="relative inline-flex h-10 items-center gap-2 rounded-[10px] border border-slate-200 bg-white pl-3.5 pr-9 text-[14px]">
            <span className="text-slate-500">Loại</span>
            <select
              value={jobType ?? ''}
              onChange={(e) => setParam('jobType', e.target.value || null)}
              className="cursor-pointer appearance-none bg-transparent pl-1 font-semibold text-slate-800 outline-none"
            >
              <option value="">Tất cả</option>
              {JOB_TYPES.map((t) => <option key={t} value={t}>{JOB_TYPE_LABEL[t]}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-500" aria-hidden="true" />
          </label>
          {active.map((f) => (
            <button key={f.key} type="button" onClick={() => setParam(f.key, null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-sc-info-bg pl-3 pr-2 text-[13px] font-medium text-sc-primary transition-colors duration-fast hover:bg-sc-surface"
              aria-label={`Bỏ lọc ${f.label}`}>
              {f.label}<X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          {active.length > 1 && (
            <Link href="/jobs" className="text-[13px] font-medium text-slate-500 underline-offset-2 hover:text-sc-primary hover:underline">Xoá tất cả</Link>
          )}
          <Pager page={page} totalPages={totalPages} onPage={setPage} className="ml-auto" />
        </div>

        {/* Lọc nhanh theo nhóm ngành (ADR-0008): một hàng cuộn ngang thay vì 2 dòng chip */}
        {(home.data?.sectors ?? []).length > 0 && (
          <div className="relative mt-3 border-t border-slate-100 pt-3">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" role="group" aria-label="Lọc theo nhóm ngành">
              <SectorChip label="Tất cả ngành" selected={!sector} onSelect={() => setParam('sector', null)} />
              {(home.data?.sectors ?? []).map((f) => (
                <SectorChip key={f.sector} label={f.sector} count={f.jobCount} selected={sector === f.sector}
                  onSelect={() => setParam('sector', sector === f.sector ? null : f.sector)} />
              ))}
            </div>
          </div>
        )}
        </div>

        {isStudent && rec.data?.cvVersionId && featured.size > 0 && (
          <FeaturedForYou
            items={[...featured.values()]}
            ranked={recItems.length}
            showCards={page === 1 && active.length === 0}
            best={best}
            saved={bookmarks.data ?? []}
            onToggleFavorite={toggleFavorite}
            onSeeAll={() => setTab('match')}
          />
        )}
        {!isStudent && (
          <p className="mt-4 rounded-xl bg-white px-4 py-3 text-[14px] text-slate-600 shadow-subtle ring-1 ring-slate-200">
            <Link href="/login?next=/jobs" className="font-semibold text-sc-primary hover:underline">Đăng nhập</Link> bằng tài khoản ứng viên và tải CV để xem độ phù hợp của bạn với từng việc làm.
          </p>
        )}

        <div className="mt-5">
          {query.isPending && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
              {Array.from({ length: PAGE_SIZE }, (_, i) => <SkeletonItem key={i} className="h-[148px] w-full rounded-2xl" />)}
            </div>
          )}

          {query.isError && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-sc-line bg-white p-8 text-center">
              <AlertCircle className="h-8 w-8 text-sc-danger-text" strokeWidth={1.5} />
              <div>
                <p className="text-[15px] font-bold text-sc-ink">Không tải được danh sách việc làm</p>
                <p className="mt-1 text-[13px] text-sc-muted">Máy chủ chưa phản hồi. Thử lại sau giây lát.</p>
              </div>
              <ScButton variant="outline" onClick={() => query.refetch()} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Thử lại
              </ScButton>
            </div>
          )}

          {query.isSuccess && visible.length === 0 && (
            <div className="rounded-2xl border border-dashed border-sc-line bg-white p-8 text-center">
              <p className="text-[15px] font-bold text-sc-ink">Chưa có việc làm phù hợp</p>
              <p className="mt-1 text-[13px] text-sc-muted">Thử từ khoá khác hoặc xoá bộ lọc để xem tất cả.</p>
            </div>
          )}

          {query.isSuccess && visible.length > 0 && (
            <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
              {visible.map((job, i) => (
                <div key={job.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 5) * 40}ms` }}>
                  <ScJobCard
                    job={job}
                    favored={bookmarks.data?.includes(job.id) ?? false}
                    onToggleFavorite={toggleFavorite}
                    featured={featured.has(job.id) ? { score: featured.get(job.id)!.overallScore ?? featured.get(job.id)!.score } : null}
                  />
                </div>
              ))}
            </div>
          )}
          {query.isSuccess && totalPages > 1 && (
            <Pager page={page} totalPages={totalPages} onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="mt-6 justify-center" />
          )}
        </div>
        </div>
        )}
      </div>

      <ScFab />
    </>
  );
}

/** Page numbers as "‹ 2/7 ›" (top of the list and again under it). */
function Pager({ page, totalPages, onPage, className }: { page: number; totalPages: number; onPage: (p: number) => void; className?: string }) {
  if (totalPages <= 1) return null;
  const btn = 'flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors duration-fast hover:border-sc-primary hover:text-sc-primary disabled:opacity-40';
  return (
    <nav className={cn('flex items-center gap-2 text-[13px] text-slate-600', className)} aria-label="Phân trang">
      <button type="button" disabled={page <= 1} onClick={() => onPage(Math.max(1, page - 1))} className={btn} aria-label="Trang trước">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[3ch] text-center tabular-nums">{page}/{totalPages}</span>
      <button type="button" disabled={page >= totalPages} onClick={() => onPage(Math.min(totalPages, page + 1))} className={btn} aria-label="Trang sau">
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}

/**
 * Compact "Độ phù hợp của bạn" + "Các kỹ năng còn thiếu" (tab Phù hợp với CV). Same numbers as before (best OKF score
 * of the current CV, tiers of the ranked jobs, learning progress the student marked); nothing recomputed or boosted.
 */
function MatchSummary({ best, tiers, total, gaps, demand }: {
  best: number | null; tiers: { strong: number; partial: number; weak: number }; total: number;
  gaps: ReturnType<typeof useSkillGaps>; demand: Map<string, number>;
}) {
  if (best == null) return null;
  const top = (gaps.data ?? []).slice(0, 5);
  return (
    <section className="mt-5 grid gap-4 rounded-2xl bg-white p-4 shadow-subtle ring-1 ring-slate-200 sm:p-5 lg:grid-cols-[auto_minmax(0,1fr)]" aria-label="Tóm tắt độ phù hợp">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 rounded-full" style={{ background: `conic-gradient(#153178 ${best * 3.6}deg, #E2E8F0 0deg)` }}
          role="img" aria-label={`Phù hợp nhất ${best}%`}>
          <div className="absolute inset-[8px] flex flex-col items-center justify-center rounded-full bg-white">
            <span className="text-[18px] font-bold leading-none text-sc-primary">{best}%</span>
            <span className="mt-0.5 text-[10px] text-slate-500">cao nhất</span>
          </div>
        </div>
        <ul className="space-y-1 text-[13px] text-slate-700">
          <li><span className={`mr-1.5 rounded-full px-2 py-0.5 text-[12px] font-bold ${scoreTone(80).pill}`}>{tiers.strong}</span>phù hợp tốt (≥ 70%)</li>
          <li><span className={`mr-1.5 rounded-full px-2 py-0.5 text-[12px] font-bold ${scoreTone(50).pill}`}>{tiers.partial}</span>một phần (40–69%)</li>
          <li><span className={`mr-1.5 rounded-full px-2 py-0.5 text-[12px] font-bold ${scoreTone(10).pill}`}>{tiers.weak}</span>cần bổ sung nhiều (&lt; 40%)</li>
        </ul>
      </div>
      <div className="min-w-0 border-t border-slate-100 pt-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-slate-900">Kỹ năng còn thiếu nên học trước</h2>
          <Link href="/roadmap" className="shrink-0 text-[13px] font-semibold text-sc-primary hover:underline">Lộ trình học →</Link>
        </div>
        {gaps.isPending && <LoadingSkeleton rows={1} />}
        {gaps.isSuccess && top.length === 0 && <p className="mt-1.5 text-[13px] text-slate-500">Bạn đã có đủ kỹ năng các tin đang mở yêu cầu.</p>}
        {top.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {top.map((s) => (
              <li key={s.skillName} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[13px] text-slate-800" title={s.skillName}>
                <span className="font-semibold">{s.skillName}</span>
                <span className="text-slate-500">
                  {s.progress > 0 ? `đã học ${s.progress}%` : demand.get(s.skillName) ? `cần ở ${demand.get(s.skillName)} việc` : 'chưa học'}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[12px] text-slate-500">Tính trên {total} việc khớp nhất với CV hiện tại (OKF). % đã học là tiến độ bạn tự đánh dấu trong lộ trình, không phải độ phù hợp.</p>
      </div>
    </section>
  );
}

/** Sector filter chip: label + job count, one selected state (navy). */
function SectorChip({ label, count, selected, onSelect }: { label: string; count?: number; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors duration-fast',
        selected ? 'bg-sc-primary text-white' : 'bg-slate-100 text-slate-700 hover:bg-sc-info-bg hover:text-sc-primary')}>
      {label}
      {count !== undefined && <span className={cn('text-[12px] tabular-nums', selected ? 'text-white/75' : 'text-slate-400')}>{count.toLocaleString('vi-VN')}</span>}
    </button>
  );
}

/**
 * "Nổi bật cho bạn": jobs that fit the student's current CV, in gold with a star (same OKF result as the "Phù hợp với
 * CV" tab; never a made-up score). Full cards on the first page without filters; a one-line reminder otherwise, since
 * the same jobs are also starred inside the list below.
 */
function FeaturedForYou({ items, ranked, showCards, best, saved, onToggleFavorite, onSeeAll }: {
  items: RecommendedJob[];
  /** All ranked jobs (the "Phù hợp với CV" tab count); `items` are those scored with enough data. */
  ranked: number;
  showCards: boolean;
  best: number | null;
  saved: string[];
  onToggleFavorite: (id: string) => void;
  onSeeAll: () => void;
}) {
  // Jobs a candidate can apply to on SCIP come first; real dataset postings (apply at the source) follow. Each card keeps
  // its own OKF score, so the order never hides a higher score: it is shown on the card.
  const ordered = [...items].sort((a, b) => Number(a.job.origin === 'DATASET') - Number(b.job.origin === 'DATASET'));
  const cards = ordered.slice(0, 4).map((r) => ({ r, job: recommendedAsSummary(r) })).filter((x) => x.job);
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-yellow-400 shadow-[0_4px_12px_rgba(217,119,6,0.3)]">
          <Star className="h-5 w-5 fill-white text-white" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-amber-950">Nổi bật cho bạn</h2>
          <p className="text-[13px] text-amber-900/80">
            {items.length} việc đủ dữ liệu để chấm{ranked > items.length && <> (trong {ranked} việc được xếp hạng)</>}{best != null && <> · cao nhất <b>{best}%</b></>}. Ưu tiên việc ứng tuyển được ngay trên SCIP; các việc này cũng được gắn
            <Star className="mx-1 inline h-3.5 w-3.5 -translate-y-px fill-amber-400 text-amber-500" aria-label="ngôi sao" />trong danh sách bên dưới.
          </p>
        </div>
      </div>
      <button type="button" onClick={onSeeAll}
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-white/80 px-3 text-[13px] font-semibold text-amber-900 ring-1 ring-amber-300 transition-colors duration-fast hover:bg-white">
        Xem xếp hạng đầy đủ <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
  return (
    <section aria-label="Việc làm nổi bật phù hợp với CV"
      className="mt-4 rounded-2xl bg-gradient-to-br from-amber-50 via-yellow-50/60 to-white p-4 ring-1 ring-amber-200 sm:p-5">
      {header}
      {showCards && cards.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
          {cards.map(({ r, job }) => (
            <ScJobCard key={r.job.id} job={job!} featured={{ score: r.overallScore ?? r.score }}
              favored={saved.includes(r.job.id)} onToggleFavorite={onToggleFavorite} />
          ))}
        </div>
      )}
    </section>
  );
}

