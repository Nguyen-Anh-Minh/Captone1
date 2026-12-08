'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Bookmark, Heart, Star } from 'lucide-react';
import { ErrorState, SkeletonItem } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { cn } from '@/utils/cn';
import { toneOf } from '@/utils/tone';
import { featuredJobs, useRecommendedJobs, useSavedJobs, useToggleBookmark, type SavedJob } from '../api/jobs-api';
import { formatSalary, formatSalaryShort } from '../utils/format';
import { ScJobCard } from './job-card';

function savedAgo(iso: string | null): string {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Lưu hôm nay';
  if (days === 1) return 'Lưu hôm qua';
  if (days < 30) return `Lưu ${days} ngày trước`;
  return `Lưu ngày ${new Date(iso).toLocaleDateString('vi-VN')}`;
}

const isOpen = (j: SavedJob) => j.status === 'PUBLISHED' && (!j.expiresAt || new Date(j.expiresAt).getTime() > Date.now());

function useUnsave() {
  const toggle = useToggleBookmark();
  const toast = useToast();
  return (id: string) => toggle.mutate({ jobId: id, saved: true }, {
    onSuccess: () => toast('Đã bỏ lưu việc làm.', 'success'),
    onError: (e) => toast(e.message, 'danger'),
  });
}

/** "Việc đã lưu" on the student overview: the latest saved jobs, one line each, with unsave. */
export function SavedJobsCompact({ limit = 4 }: { limit?: number }) {
  const q = useSavedJobs();
  const rec = useRecommendedJobs(true);
  const featured = featuredJobs(rec.data?.items);
  const unsave = useUnsave();

  if (q.isPending) return <div className="space-y-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <SkeletonItem key={i} className="h-11 w-full rounded-xl" />)}</div>;
  if (q.isError) return <p className="text-[14px] text-sc-danger-text">{q.error.message}</p>;
  if (q.data.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-[14px] text-slate-600">
        <Heart className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>Bấm <Heart className="inline h-3.5 w-3.5 -translate-y-px text-sc-danger-text" aria-label="trái tim" /> ở tin tuyển dụng để lưu lại và xem nhanh ở đây.{' '}
          <Link href="/jobs" className="font-semibold text-sc-primary hover:underline">Tìm việc</Link></span>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-slate-100">
      {q.data.slice(0, limit).map((job) => {
        const star = featured.get(job.id);
        const open = isOpen(job);
        return (
          <li key={job.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <Link href={`/jobs/${job.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold ${toneOf(job.company.name)}`}>
                {job.company.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  {star && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" aria-label="Phù hợp CV" />}
                  <span className={cn('truncate text-[15px] font-semibold group-hover:text-sc-primary', open ? 'text-slate-900' : 'text-slate-400 line-through')}>{job.title}</span>
                </span>
                <span className="block truncate text-[13px] text-slate-500">
                  {job.company.name} · {open ? <span title={formatSalary(job)}>{formatSalaryShort(job)}</span> : 'Đã ngừng tuyển'} · {savedAgo(job.savedAt)}
                </span>
              </span>
            </Link>
            <button type="button" onClick={() => unsave(job.id)} aria-label={`Bỏ lưu ${job.title}`}
              className="shrink-0 rounded-full p-2 text-sc-danger-text transition-[background-color,transform] duration-fast hover:bg-sc-error-bg active:scale-90">
              <Heart className="h-[18px] w-[18px] fill-current" strokeWidth={1.8} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type Filter = 'all' | 'open' | 'closed';
type Sort = 'saved' | 'salary';

/** /student/saved — every saved job as a full card, newest save first, with filters for open / closed. */
export function SavedJobsPage() {
  const q = useSavedJobs();
  const rec = useRecommendedJobs(true);
  const featured = featuredJobs(rec.data?.items);
  const unsave = useUnsave();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('saved');

  const list = useMemo(() => {
    const rows = (q.data ?? []).filter((j) => (filter === 'all' ? true : filter === 'open' ? isOpen(j) : !isOpen(j)));
    if (sort === 'salary') rows.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? -1) - (a.salaryMax ?? a.salaryMin ?? -1));
    return rows;
  }, [q.data, filter, sort]);
  const openCount = (q.data ?? []).filter(isOpen).length;
  const total = q.data?.length ?? 0;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sc-error-bg text-sc-danger-text">
            <Bookmark className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-[26px] font-bold leading-tight text-sc-primary">Việc đã lưu</h1>
            <p className="text-[14px] text-slate-600">
              {q.isSuccess ? <>{total} việc đã lưu · {openCount} đang tuyển</> : 'Các tin bạn đã bấm lưu để xem lại'}
            </p>
          </div>
        </div>
        {total > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-white p-1 shadow-subtle ring-1 ring-slate-200" role="group" aria-label="Lọc việc đã lưu">
              {([['all', 'Tất cả'], ['open', 'Đang tuyển'], ['closed', 'Đã ngừng']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
                  className={cn('h-8 rounded-lg px-3 text-[13px] font-semibold transition-colors duration-fast',
                    filter === k ? 'bg-sc-primary text-white' : 'text-slate-600 hover:text-sc-primary')}>{label}</button>
              ))}
            </div>
            <label className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-[13px] shadow-subtle ring-1 ring-slate-200">
              <span className="text-slate-500">Sắp xếp</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="cursor-pointer bg-transparent font-semibold text-slate-800 outline-none">
                <option value="saved">Mới lưu</option>
                <option value="salary">Lương cao</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {q.isPending && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => <SkeletonItem key={i} className="h-[148px] w-full rounded-2xl" />)}
        </div>
      )}
      {q.isError && <div className="mt-6"><ErrorState title="Không tải được việc đã lưu" message={q.error.message} onRetry={() => q.refetch()} /></div>}

      {q.isSuccess && total === 0 && (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Heart className="h-10 w-10 text-slate-300" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-[16px] font-bold text-slate-800">Bạn chưa lưu việc làm nào</p>
          <p className="max-w-md text-[14px] text-slate-500">Bấm biểu tượng trái tim ở thẻ hoặc trang chi tiết tin tuyển dụng để lưu lại, rồi quay lại đây xem bất cứ lúc nào.</p>
          <ScButton href="/jobs" className="mt-2">Tìm việc làm</ScButton>
        </div>
      )}

      {q.isSuccess && total > 0 && list.length === 0 && (
        <p className="mt-6 rounded-xl bg-white px-4 py-6 text-center text-[14px] text-slate-500 ring-1 ring-slate-200">Không có việc nào trong nhóm này.</p>
      )}

      {list.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
          {list.map((job) => {
            const star = featured.get(job.id);
            const open = isOpen(job);
            return (
              <div key={job.id} className="flex min-w-0 flex-col gap-1.5">
                <div className={cn(!open && 'opacity-60 grayscale-[40%]')}>
                  <ScJobCard job={job} favored onToggleFavorite={unsave}
                    featured={star && open ? { score: star.overallScore ?? star.score } : null} />
                </div>
                <p className="flex items-center justify-between px-1 text-[12px] text-slate-500">
                  <span>{savedAgo(job.savedAt)}</span>
                  {!open && <span className="font-semibold text-sc-danger-text">Đã ngừng tuyển</span>}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
