'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useJobs } from '../api/jobs-api';
import type { JobSummary } from '../types';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScDonut } from '@/components/sc/donut';
import { ScFab } from '@/components/sc/fab';
import { ScProgress } from '@/components/sc/progress';
import { LoadingSkeleton } from '@/components/feedback/states';
import { ScJobCard } from './job-card';

/**
 * FE-1 — Job Search theo UI Design Document v1.2, mục 2.1.9:
 * 1. "Việc làm tốt nhất" (h2 1.5rem đậm, màu Primary)
 * 2. Lọc "Lọc theo: Mức lương" + "Xem tất cả" (13px, xám)
 * 3. Job card x6, 2 cột (radius 8px)
 * 4. Thẻ tóm tắt: donut "Độ phù hợp của bạn" 40% "Trung bình" + gợi ý + "Cập nhật hồ sơ"
 * 5. Thẻ kỹ năng còn thiếu: SQL 85%, Python 70%, React 40%, Docker 50% + "Xem lộ trình học"
 * 6. Floating button "Trợ lý AI".
 * Dữ liệu thật qua useJobs (GET /jobs) — đủ 3 trạng thái tải/lỗi/rỗng.
 */

type SortKey = 'salary' | 'newest';

const SORT_LABEL: Record<SortKey, string> = {
  salary: 'Lọc theo: Mức lương',
  newest: 'Lọc theo: Mới nhất',
};

const MISSING_SKILLS = [
  { name: 'SQL', score: 85 },
  { name: 'Python', score: 70 },
  { name: 'React', score: 40 },
  { name: 'Docker', score: 50 },
];

const PAGE_SIZE = 6;

export function JobSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const location = searchParams.get('location') ?? '';

  const [sort, setSort] = useState<SortKey>('salary');
  const [page, setPage] = useState(1);
  const [favorites, setFavorites] = useState<string[]>([]);

  // useJobs trả Page.size của server — mình chỉ cắt 6 thẻ/trang theo design (2 cột x 3 hàng).
  const query = useJobs({ q, page });

  useEffect(() => {
    setPage(1);
  }, [q, location]);

  function toggleFavorite(id: string) {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }

  const items: JobSummary[] = query.data?.items ?? [];
  const serverTotal = query.data?.total ?? 0;

  const sorted = useMemo(() => {
    const copy = [...items];
    if (sort === 'salary') {
      copy.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? -1) - (a.salaryMax ?? a.salaryMin ?? -1));
    }
    return copy;
  }, [items, sort]);

  const visible = sorted.slice(0, PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(serverTotal / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        {/* ===== Cột trái: danh sách việc làm ===== */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-extrabold text-sc-primary">
              {q ? `Kết quả cho "${q}"` : 'Việc làm tốt nhất'}
            </h2>

            <div className="flex items-center gap-4">
              {/* Lọc (mục 2.1.9.2) */}
              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Lọc danh sách việc làm"
                  className="cursor-pointer appearance-none rounded-[4px] border border-sc-line bg-white py-2 pl-3 pr-8 text-[13px] text-sc-ink outline-none focus:ring-2 focus:ring-sc-primary/25"
                >
                  {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                    <option key={k} value={k}>
                      {SORT_LABEL[k]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sc-muted" />
              </div>

              <Link
                href="/jobs"
                className="inline-flex items-center gap-1 text-[13px] text-sc-muted transition-colors hover:text-sc-primary"
              >
                Xem tất cả <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* 3 trạng thái dữ liệu */}
          {query.isPending && <LoadingSkeleton rows={3} />}

          {query.isError && (
            <div className="flex flex-col items-center gap-3 rounded-[8px] border border-dashed border-sc-line bg-white p-8 text-center">
              <AlertCircle className="h-8 w-8 text-sc-danger-text" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-bold text-sc-ink">Không tải được danh sách việc làm</p>
                <p className="mt-1 text-xs text-sc-muted">
                  Máy chủ chưa phản hồi (kiểm tra backend Core ở cổng 3001 đã chạy chưa).
                </p>
              </div>
              <ScButton variant="outline" onClick={() => query.refetch()} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Thử lại
              </ScButton>
            </div>
          )}

          {query.isSuccess && visible.length === 0 && (
            <div className="rounded-[8px] border border-dashed border-sc-line bg-white p-8 text-center">
              <p className="text-sm font-bold text-sc-ink">Chưa có việc làm phù hợp</p>
              <p className="mt-1 text-xs text-sc-muted">Thử từ khoá khác hoặc xoá bộ lọc để xem tất cả.</p>
            </div>
          )}

          {/* Lưới 2 cột x 3 hàng (mục 2.1.9.4) */}
          {query.isSuccess && visible.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {visible.map((job) => (
                  <ScJobCard
                    key={job.id}
                    job={job}
                    favored={favorites.includes(job.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>

              {/* Phân trang */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="cursor-pointer rounded-[4px] border border-sc-line p-2 text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Trang trước"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-[13px] text-sc-muted">
                    Trang <b className="text-sc-ink">{page}</b> / {totalPages} · {serverTotal} việc làm
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="cursor-pointer rounded-[4px] border border-sc-line p-2 text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Trang sau"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* ===== Cột phải: độ phù hợp + kỹ năng còn thiếu ===== */}
        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          {/* Thẻ tóm tắt (mục 2.1.9.5–7) */}
          <ScCard className="p-5">
            <h3 className="text-sm font-bold text-sc-ink">Độ phù hợp của bạn</h3>
            <div className="mt-4 flex justify-center">
              <ScDonut value={40} centerLabel="Trung bình" size={128} />
            </div>
            <p className="mt-4 text-center text-xs text-sc-muted">
              Cập nhật kỹ năng để tăng độ phù hợp
            </p>
            <ScButton variant="primary" fullWidth href="/student/cv" className="mt-4">
              Cập nhật hồ sơ
            </ScButton>
          </ScCard>

          {/* Kỹ năng còn thiếu (mục 2.1.9.8–11) */}
          <ScCard className="p-5">
            <h3 className="text-sm font-bold text-sc-ink">Các kỹ năng còn thiếu</h3>
            <div className="mt-4 space-y-3">
              {MISSING_SKILLS.map((s) => (
                <div key={s.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-sc-ink">{s.name}</span>
                    <span className="text-sc-muted">{s.score}%</span>
                  </div>
                  <ScProgress value={s.score} />
                </div>
              ))}
            </div>
            <ScButton variant="outline" fullWidth href="/roadmap" className="mt-5">
              Xem lộ trình học
            </ScButton>
          </ScCard>

          {/* Gợi ý từ khoá nhanh */}
          <ScCard className="p-5">
            <h3 className="text-sm font-bold text-sc-ink">Tìm theo ngành</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {['CNTT', 'Kinh doanh', 'Marketing', 'Kế toán', 'Nhân sự'].map((tag) => (
                <ScChip
                  key={tag}
                  label={tag}
                  selected={q === tag}
                  onSelect={() => router.push(`/jobs?q=${encodeURIComponent(tag)}`)}
                />
              ))}
            </div>
          </ScCard>
        </aside>
      </div>

      <ScFab />
    </div>
  );
}
