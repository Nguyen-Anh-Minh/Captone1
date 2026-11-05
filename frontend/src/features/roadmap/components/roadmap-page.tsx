'use client';

import { CheckCircle2, Info } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import { ROADMAP_API_READY, useMyRoadmap, useUpdateRoadmapItem } from '../api/roadmap-api';
import { PRIORITY_LABEL, type RoadmapItem, type RoadmapPriority } from '../types';

const PRIORITY_TONE: Record<RoadmapPriority, Tone> = { HIGH: 'danger', MEDIUM: 'warning', LOW: 'neutral' };

/** "Lộ trình học kỹ năng" screen (Figma frame 7). */
export function RoadmapPage() {
  const query = useMyRoadmap();

  if (query.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-32" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;

  const { items, targetJob } = query.data;
  if (items.length === 0) {
    return (
      <EmptyState
        title="Chưa có lộ trình học"
        description="Tải CV lên để hệ thống phân tích kỹ năng còn thiếu và gợi ý lộ trình cho bạn."
      />
    );
  }

  const done = items.filter((i) => i.status === 'DONE').length;
  const percent = Math.round((done / items.length) * 100);
  const totalWeeks = Math.max(...items.map((i) => i.weekTo));

  return (
    <div className="space-y-5">
      {!ROADMAP_API_READY && (
        <div className="flex items-start gap-2 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <p>
            <strong>Dữ liệu mẫu.</strong> API lộ trình học (<code>GET /students/me/roadmap</code>) chưa có ở Core, nên
            màn này đang hiển thị ví dụ và tiến độ chỉ lưu tạm trên trình duyệt.
          </p>
        </div>
      )}

      <section className="rounded-card border border-border bg-surface p-6 shadow-subtle">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-6">
            <ProgressRing percent={percent} />
            <div>
              <h2 className="text-lg font-semibold text-navy-800">Mong muốn công việc</h2>
              <p className="mt-1 text-sm text-slate-700">
                {targetJob ? `Mục tiêu: ${targetJob.title}. ` : ''}Hoàn thành lộ trình sẽ đạt{' '}
                <span className="font-semibold text-match-high">100%</span> kỹ năng yêu cầu.
              </p>
              <p className="mt-1 text-sm text-muted">
                {items.length} kỹ năng cần học · khoảng {totalWeeks} tuần · đã xong {done}/{items.length}
              </p>
            </div>
          </div>
          <Badge tone="neutral">{targetJob ? targetJob.title : 'Tất cả việc làm đang mở'}</Badge>
        </div>
      </section>

      <ol className="space-y-4">
        {items.map((item, index) => (
          <RoadmapItemCard key={item.id} item={item} order={index + 1} />
        ))}
      </ol>
    </div>
  );
}

function RoadmapItemCard({ item, order }: { item: RoadmapItem; order: number }) {
  const toast = useToast();
  const update = useUpdateRoadmapItem();
  const isDone = item.status === 'DONE';

  function toggle() {
    update.mutate(
      { id: item.id, status: isDone ? 'IN_PROGRESS' : 'DONE' },
      {
        onSuccess: () => toast(isDone ? `Đã chuyển "${item.skillName}" về đang học.` : `Đã học xong "${item.skillName}".`, 'success'),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <li
      className={cn(
        'rounded-card border bg-surface p-5 shadow-subtle transition-colors',
        isDone ? 'border-match-high-border bg-match-high-bg/30' : 'border-primary/30',
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white',
              isDone ? 'bg-match-high' : 'bg-navy-800',
            )}
          >
            {isDone ? <CheckCircle2 className="h-4 w-4" strokeWidth={2} /> : order}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold text-main">{item.skillName}</h3>
              <Badge tone={PRIORITY_TONE[item.priority]}>{PRIORITY_LABEL[item.priority]}</Badge>
              <Badge tone="match-high">
                Tuần {item.weekFrom}
                {item.weekTo !== item.weekFrom ? ` – ${item.weekTo}` : ''}
              </Badge>
              {item.status === 'IN_PROGRESS' && <Badge tone="info">Đang học</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted">Cần cho việc: {item.neededFor.join(', ')}</p>
            <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-slate-700">
              {item.resources.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
        <Button variant={isDone ? 'secondary' : 'outline'} size="sm" onClick={toggle} loading={update.isPending}>
          {isDone ? 'Học lại' : 'Đã học xong'}
        </Button>
      </div>
      {item.practice && (
        <p className="mt-4 rounded-control bg-primary-light px-4 py-2.5 text-sm text-slate-700">
          <span className="font-semibold text-navy-800">Bài thực hành: </span>
          {item.practice}
        </p>
      )}
    </li>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`Đã hoàn thành ${percent}%`}>
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={radius} fill="none" strokeWidth="8" className="stroke-slate-200" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-navy-800 transition-[stroke-dashoffset] duration-500"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-base font-bold text-navy-800">
        {percent}%
      </span>
    </div>
  );
}
