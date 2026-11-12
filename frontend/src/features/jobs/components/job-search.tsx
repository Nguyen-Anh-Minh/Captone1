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
} from 'lucide-react';
import { useBookmarkIds, useHomeSummary, useJobs, useSkillGaps, useToggleBookmark } from '../api/jobs-api';
import type { JobSort, JobSummary, JobType } from '../types';
import { useSessionRole } from '@/hooks/use-session-role';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScChip } from '@/components/sc/chip';
import { ScFab } from '@/components/sc/fab';
import { LoadingSkeleton } from '@/components/feedback/states';
import { ScJobCard } from './job-card';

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
  salary: 'Mức lương',
};

const JOB_TYPES: JobType[] = ['INTERNSHIP', 'FRESHER', 'PART_TIME'];
const asJobType = (v: string | null): JobType | undefined => JOB_TYPES.find((t) => t === v);

const PAGE_SIZE = 6;

export function JobSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const searchParams = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const location = searchParams.get('location') ?? '';
  const field = searchParams.get('field') ?? '';
  const companyId = searchParams.get('companyId') ?? '';
  const jobType = asJobType(searchParams.get('jobType'));

  const [sort, setSort] = useState<JobSort>('newest');
  const [page, setPage] = useState(1);
  const role = useSessionRole();
  const isStudent = role === 'STUDENT';

  const query = useJobs({
    q: q || undefined,
    location: location || undefined,
    field: field || undefined,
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

  useEffect(() => {
    setPage(1);
  }, [q, location, field, companyId, jobType, sort]);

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
  const heading = q ? `Kết quả cho "${q}"` : field ? `Việc làm ngành ${field}` : 'Việc làm tốt nhất';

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
      <div className="bg-sc-primary">
        <form
          key={`${q}|${location}`}
          onSubmit={submitSearch}
          role="search"
          aria-label="Tìm việc làm"
          className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row"
        >
          <label className="flex h-11 flex-1 items-center gap-3 rounded-[10px] bg-white px-4">
            <Search className="h-[18px] w-[18px] text-sc-primary" strokeWidth={2} aria-hidden="true" />
            <span className="sr-only">Vị trí, kỹ năng hoặc từ khóa</span>
            <input name="q" defaultValue={q} placeholder="Vị trí, kỹ năng hoặc từ khóa" className="w-full bg-transparent text-[15px] outline-none placeholder:text-sc-muted" />
          </label>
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
        <h1 className="text-[26px] font-bold text-sc-primary">{heading}</h1>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* "Lọc theo | Mức lương" */}
          <label className="relative inline-flex h-10 items-center gap-2 rounded-full border border-sc-input-line/50 bg-white pl-4 pr-9 text-[14px]">
            <SlidersHorizontal className="h-4 w-4 text-sc-muted" aria-hidden="true" />
            <span className="text-sc-chip-text">Lọc theo</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value === 'salary' ? 'salary' : 'newest')}
              className="cursor-pointer appearance-none bg-transparent pl-2 font-semibold text-sc-muted outline-none"
            >
              {(Object.keys(SORT_LABEL) as JobSort[]).map((k) => (
                <option key={k} value={k}>{SORT_LABEL[k]}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-sc-muted" aria-hidden="true" />
          </label>

          <div className="flex items-center gap-3 text-[14px] text-sc-chip-text">
            <Link href="/jobs" className="font-medium transition-colors hover:text-sc-primary">Xem tất cả</Link>
            {totalPages > 1 && <span className="text-[13px]">{page}/{totalPages}</span>}
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-sc-chip-text/60 transition-colors hover:border-sc-primary hover:text-sc-primary disabled:opacity-40"
              aria-label="Trang trước"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-sc-chip-text/60 transition-colors hover:border-sc-primary hover:text-sc-primary disabled:opacity-40"
              aria-label="Trang sau"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Lọc nhanh theo ngành */}
        {(home.data?.fields ?? []).length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(home.data?.fields ?? []).slice(0, 8).map((f) => (
              <ScChip
                key={f.field}
                label={`${f.field} (${f.jobCount})`}
                selected={field === f.field}
                onSelect={() => router.push(field === f.field ? '/jobs' : `/jobs?field=${encodeURIComponent(f.field)}`)}
              />
            ))}
          </div>
        )}

        <div className="mt-6">
          {query.isPending && <LoadingSkeleton rows={3} />}

          {query.isError && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-sc-line bg-white p-8 text-center">
              <AlertCircle className="h-8 w-8 text-sc-danger-text" strokeWidth={1.5} />
              <div>
                <p className="text-[15px] font-bold text-sc-ink">Không tải được danh sách việc làm</p>
                <p className="mt-1 text-[13px] text-sc-muted">Máy chủ chưa phản hồi (kiểm tra backend Core ở cổng 3001 đã chạy chưa).</p>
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
            <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
              {visible.map((job) => (
                <ScJobCard
                  key={job.id}
                  job={job}
                  favored={bookmarks.data?.includes(job.id) ?? false}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          )}
        </div>

        {/* ===== Độ phù hợp + kỹ năng còn thiếu ===== */}
        <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-2">
          <section className="flex flex-col rounded-2xl border border-sc-input-line/40 bg-white p-6">
            <h2 className="text-[20px] font-bold text-sc-primary">Độ phù hợp của bạn</h2>
            {/* % phù hợp tính theo CV thật ở trang chi tiết (GET /match); không hiển thị số trung bình giả ở đây */}
            <p className="mt-4 flex-1 text-[14px] leading-relaxed text-sc-muted">
              {isStudent
                ? 'Mở một việc làm để xem % phù hợp được tính từ CV mới nhất của bạn. Cập nhật hồ sơ và kỹ năng để tăng độ phù hợp.'
                : 'Đăng nhập bằng tài khoản ứng viên và tải CV để xem % phù hợp với từng việc làm.'}
            </p>
            <ScButton variant="primary" fullWidth href={isStudent ? '/student/profile' : '/login?next=/jobs'} className="mt-5">
              {isStudent ? 'Cập nhật hồ sơ' : 'Đăng nhập'}
            </ScButton>
          </section>

          <section className="flex flex-col rounded-2xl border border-sc-input-line/40 bg-white p-6">
            <h2 className="text-[20px] font-bold text-sc-primary">Các kỹ năng còn thiếu</h2>
            <div className="mt-4 flex-1">
              {!isStudent && <p className="text-[14px] text-sc-muted">Đăng nhập để xem kỹ năng các tin đang mở yêu cầu mà bạn còn thiếu.</p>}
              {isStudent && gaps.isPending && <LoadingSkeleton rows={2} />}
              {isStudent && gaps.isError && <p className="text-[14px] text-sc-muted">Chưa tạo được lộ trình học (cần CV và tin đang mở).</p>}
              {isStudent && gaps.isSuccess && gaps.data.length === 0 && (
                <p className="text-[14px] text-sc-muted">Bạn đã có đủ kỹ năng mà các tin đang mở yêu cầu.</p>
              )}
              {isStudent && gaps.isSuccess && gaps.data.length > 0 && (
                <ul className="space-y-3.5">
                  {gaps.data.map((s) => (
                    <li key={s.skillName} className="grid grid-cols-[96px_minmax(0,1fr)_44px] items-center gap-4 text-[14px]">
                      <span className="truncate font-bold text-sc-muted">{s.skillName}</span>
                      <span className="h-2 overflow-hidden rounded bg-sc-line" aria-hidden="true">
                        <span className="block h-full rounded bg-sc-bar" style={{ width: `${s.progress}%` }} />
                      </span>
                      <span className="text-right font-bold text-sc-muted">{s.progress}%</span>
                    </li>
                  ))}
                </ul>
              )}
              {isStudent && gaps.isSuccess && gaps.data.length > 0 && (
                <p className="mt-3 text-[12px] text-sc-chip-text">% là tiến độ học bạn tự đánh dấu trong lộ trình.</p>
              )}
            </div>
            <ScButton variant="outline" fullWidth href="/roadmap" className="mt-5">
              Xem lộ trình học
            </ScButton>
          </section>
        </div>
      </div>

      <ScFab />
    </>
  );
}
