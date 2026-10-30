'use client';

import { useState, useMemo, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpDown, Briefcase, Search, Bookmark, Sparkles, Filter, Check } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { useToast } from '@/components/feedback/toast';
import { useJobs } from '../api/jobs-api';
import { JobCard } from './job-card';
import { JobFilters, type FilterState } from './job-filters';
import { JobDetailDialog } from './job-detail-dialog';
import type { JobSummary } from '../types';

const POPULAR_TAGS = [
  { label: 'Tất cả', q: '' },
  { label: 'React / Next.js', q: 'React' },
  { label: 'Node.js / Express', q: 'Node' },
  { label: 'Python / AI', q: 'Python' },
  { label: 'Fresher', q: 'Fresher' },
  { label: 'Thực tập sinh', q: 'Intern' },
  { label: 'Remote', q: 'Remote' },
];

export function JobSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const q = searchParams.get('q') ?? '';
  const page = Number(searchParams.get('page') ?? '1');

  const [sortBy, setSortBy] = useState<'match' | 'newest'>('match');
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [selectedJob, setSelectedJob] = useState<{
    job: JobSummary;
    score: number;
    reason: string;
  } | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    jobTypes: [],
    locations: [],
    isRemoteOnly: false,
    minMatch: 0,
  });

  const jobs = useJobs({ q, page });

  function submitSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    applySearchParam(value);
  }

  function applySearchParam(val: string) {
    const params = new URLSearchParams(searchParams);
    if (val) {
      params.set('q', val);
    } else {
      params.delete('q');
    }
    params.delete('page');
    router.push(params.toString() ? `${pathname}?${params.toString()}` : pathname);
  }

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams(searchParams);
    if (newPage > 1) {
      params.set('page', String(newPage));
    } else {
      params.delete('page');
    }
    router.push(params.toString() ? `${pathname}?${params.toString()}` : pathname);
  }

  function handleSaveToggle(jobId: string) {
    setSavedJobIds((prev) => {
      const exists = prev.includes(jobId);
      if (exists) {
        toast('Đã bỏ lưu tin tuyển dụng', 'neutral');
        return prev.filter((id) => id !== jobId);
      } else {
        toast('Đã lưu tin tuyển dụng vào danh sách yêu thích', 'success');
        return [...prev, jobId];
      }
    });
  }

  // Filter and sort items locally based on filter state & sort selection
  const filteredAndSortedItems = useMemo(() => {
    if (!jobs.data?.items) return [];

    let items = [...jobs.data.items];

    // Filter by saved only if active
    if (onlySaved) {
      items = items.filter((j) => savedJobIds.includes(j.id));
    }

    // Filter by job types
    if (filters.jobTypes.length > 0) {
      items = items.filter((j) => filters.jobTypes.includes(j.jobType));
    }

    // Filter by locations
    if (filters.locations.length > 0) {
      items = items.filter((j) =>
        filters.locations.some((loc) => j.location.toLowerCase().includes(loc.toLowerCase())),
      );
    }

    // Filter by remote
    if (filters.isRemoteOnly) {
      items = items.filter((j) => j.isRemote);
    }

    // Assign mock OKF match scores for sorting demonstration
    const withScores = items.map((j) => {
      const matchScore = (j.id.charCodeAt(0) % 35) + 65;
      return { ...j, _matchScore: matchScore };
    });

    // Filter by minimum match
    const matchFiltered =
      filters.minMatch > 0
        ? withScores.filter((j) => j._matchScore >= filters.minMatch)
        : withScores;

    // Sort
    if (sortBy === 'match') {
      matchFiltered.sort((a, b) => b._matchScore - a._matchScore);
    } else {
      matchFiltered.sort((a, b) => {
        const da = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const db = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return db - da;
      });
    }

    return matchFiltered;
  }, [jobs.data?.items, filters, sortBy, onlySaved, savedJobIds]);

  return (
    <div className="space-y-6">
      {/* Search Header Bar with Tags */}
      <div className="rounded-card border border-border bg-surface p-5 sm:p-6 shadow-subtle space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-main">
            Sàn Việc làm & Thực tập Chuẩn hóa OKF
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Tìm kiếm cơ hội phù hợp với năng lực kỹ thuật của bạn, đối soát trực tiếp theo chuẩn thị trường thực tế.
          </p>
        </div>

        <form onSubmit={submitSearch} className="flex flex-col sm:flex-row gap-2.5" role="search">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" strokeWidth={1.5} />
            <Input
              id="q"
              name="q"
              defaultValue={q}
              key={q}
              placeholder="Tìm theo vị trí thực tập, kỹ năng (React, Python, Java...) hoặc tên công ty"
              className="pl-10 h-11 text-sm bg-slate-50/50"
            />
          </div>
          <Button type="submit" variant="primary" size="md" className="shrink-0 h-11 px-6 font-semibold">
            Tìm việc ngay
          </Button>
        </form>

        {/* Quick Filter Tags */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs font-semibold text-muted mr-1">Từ khoá nổi bật:</span>
          {POPULAR_TAGS.map((tag) => {
            const isSelected = (!tag.q && !q) || (tag.q && q.toLowerCase() === tag.q.toLowerCase());
            return (
              <button
                key={tag.label}
                type="button"
                onClick={() => applySearchParam(tag.q)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-primary text-white border-primary shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-main'
                }`}
              >
                {tag.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-column layout: Left Filter, Right Content */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column: Filters */}
        <JobFilters
          filters={filters}
          onChange={setFilters}
          onReset={() =>
            setFilters({
              jobTypes: [],
              locations: [],
              isRemoteOnly: false,
              minMatch: 0,
            })
          }
        />

        {/* Right Column: Results & Sorting */}
        <div className="flex-1 w-full space-y-4">
          {/* Controls bar: Results count, Saved jobs filter & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-main">
                {jobs.isSuccess
                  ? `${filteredAndSortedItems.length} vị trí phù hợp`
                  : 'Đang tải danh sách việc làm…'}
              </span>
              {q && (
                <span className="text-xs text-muted">
                  cho từ khoá &ldquo;<strong className="text-main font-medium">{q}</strong>&rdquo;
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {/* Toggle Saved jobs button */}
              <button
                type="button"
                onClick={() => setOnlySaved(!onlySaved)}
                className={`inline-flex items-center gap-1.5 rounded-control px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  onlySaved
                    ? 'border-blue-300 bg-blue-50 text-primary'
                    : 'border-border bg-white text-muted hover:text-main hover:bg-slate-50'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" fill={onlySaved ? 'currentColor' : 'none'} />
                <span>Đã lưu ({savedJobIds.length})</span>
              </button>

              {/* Sorting select */}
              <div className="flex items-center gap-2 text-xs">
                <ArrowUpDown className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
                <span className="text-muted hidden sm:inline">Sắp xếp:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'match' | 'newest')}
                  className="rounded-control border border-border bg-surface px-2.5 py-1 text-xs text-main font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="match">Độ phù hợp OKF cao nhất</option>
                  <option value="newest">Tin mới đăng nhất</option>
                </select>
              </div>
            </div>
          </div>

          {/* Results State */}
          {jobs.isPending && <LoadingSkeleton rows={4} />}

          {jobs.isError && (
            <ErrorState
              title="Không thể tải danh sách việc làm"
              message={jobs.error.message}
              onRetry={() => jobs.refetch()}
            />
          )}

          {jobs.isSuccess && filteredAndSortedItems.length === 0 && (
            <EmptyState
              icon={<Briefcase className="h-6 w-6 text-slate-400" strokeWidth={1.5} />}
              title={onlySaved ? 'Chưa có việc làm nào được lưu' : 'Không tìm thấy việc làm phù hợp'}
              description={
                onlySaved
                  ? 'Bấm vào biểu tượng dấu trang trên các thẻ việc làm để lưu lại và xem sau.'
                  : 'Thử tìm kiếm với từ khoá mở rộng hơn hoặc xoá bớt các điều kiện lọc.'
              }
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOnlySaved(false);
                    setFilters({
                      jobTypes: [],
                      locations: [],
                      isRemoteOnly: false,
                      minMatch: 0,
                    });
                    if (q) router.push(pathname);
                  }}
                >
                  Xoá bộ lọc và xem tất cả
                </Button>
              }
            />
          )}

          {jobs.isSuccess && filteredAndSortedItems.length > 0 && (
            <div className="space-y-3">
              {filteredAndSortedItems.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  matchScore={job._matchScore}
                  isSaved={savedJobIds.includes(job.id)}
                  onSaveToggle={handleSaveToggle}
                  onSelect={(selected, score, reason) =>
                    setSelectedJob({ job: selected, score, reason })
                  }
                />
              ))}

              {/* Pagination */}
              {jobs.data.total > 10 && (
                <div className="pt-4 border-t border-border">
                  <Pagination
                    page={page}
                    size={10}
                    total={jobs.data.total}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Job Detail & Quick Apply Dialog */}
      <JobDetailDialog
        job={selectedJob?.job ?? null}
        matchScore={selectedJob?.score ?? 80}
        matchReason={selectedJob?.reason}
        open={Boolean(selectedJob)}
        onClose={() => setSelectedJob(null)}
        isSaved={selectedJob ? savedJobIds.includes(selectedJob.job.id) : false}
        onSaveToggle={handleSaveToggle}
      />
    </div>
  );
}
