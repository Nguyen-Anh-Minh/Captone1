'use client';

import { useState } from 'react';
import { BookOpen, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDonut } from '@/components/sc/donut';
import { ScField, ScSelect } from '@/components/sc/field';
import { cn } from '@/utils/cn';
import { useMyRoadmap, useRefreshRoadmap, useTargetJobs, useUpdateRoadmapItem } from '../api/roadmap-api';
import { priorityLabel, type RoadmapItem } from '../types';

/** "Lộ trình học kỹ năng" (UI Design Document v1.2, 2.1.12) on the Core roadmap API. */
export function RoadmapPage() {
  const toast = useToast();
  const [jobId, setJobId] = useState<string | null>(null);
  const roadmap = useMyRoadmap(jobId);
  const targets = useTargetJobs();
  const refresh = useRefreshRoadmap(jobId);

  function recompute() {
    refresh.mutate(undefined, {
      onSuccess: () => toast('Đã cập nhật lộ trình theo kỹ năng hiện tại của bạn.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-sc-ink">Lộ trình học kỹ năng</h1>
          <p className="mt-1 text-sm text-sc-muted">
            Kỹ năng còn thiếu so với việc làm bạn nhắm tới, sắp theo thứ tự nên học.
          </p>
        </div>
        <ScField label="Vị trí mục tiêu" htmlFor="roadmap-target" className="w-full sm:w-80">
          <ScSelect id="roadmap-target" value={jobId ?? ''} onChange={(e) => setJobId(e.target.value || null)}>
            <option value="">Tất cả việc làm đang mở</option>
            {targets.data?.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.company.name}
              </option>
            ))}
          </ScSelect>
        </ScField>
      </div>

      {roadmap.isPending ? (
        <LoadingSkeleton rows={4} className="mt-6 [&>div]:h-28" />
      ) : roadmap.isError ? (
        <ErrorState className="mt-6" message={roadmap.error.message} onRetry={() => roadmap.refetch()} />
      ) : (
        <>
          <ScCard className="mt-6 flex flex-col items-center gap-6 p-5 sm:flex-row sm:p-6">
            <ScDonut value={roadmap.data.progress.percent} centerLabel="Hoàn thành" size={128} />
            <div className="flex-1">
              <h2 className="text-base font-bold text-sc-ink">{roadmap.data.title}</h2>
              <p className="mt-1 text-sm text-sc-muted">
                {roadmap.data.progress.total} kỹ năng cần học · khoảng {roadmap.data.totalWeeks} tuần · đã xong{' '}
                {roadmap.data.progress.completed}/{roadmap.data.progress.total}
              </p>
              <p className="mt-2 text-xs text-sc-muted">
                Thời lượng là ước tính (khoảng 10 giờ học mỗi tuần). Thêm kỹ năng ở Hồ sơ rồi bấm “Cập nhật lộ trình”.
              </p>
            </div>
            <ScButton
              variant="outline"
              onClick={recompute}
              disabled={refresh.isPending}
              leftIcon={<RefreshCw className={cn('h-4 w-4', refresh.isPending && 'animate-spin')} />}
            >
              Cập nhật lộ trình
            </ScButton>
          </ScCard>

          {roadmap.data.items.length === 0 ? (
            <ScCard className="mt-5 p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-sc-success-text" strokeWidth={1.6} />
              <p className="mt-2 text-sm font-bold text-sc-ink">Bạn đã có đủ kỹ năng mà các tin này yêu cầu</p>
              <p className="mt-1 text-xs text-sc-muted">Chọn vị trí mục tiêu khác, hoặc cập nhật kỹ năng trong Hồ sơ & CV.</p>
            </ScCard>
          ) : (
            <ol className="mt-5 space-y-3.5">
              {roadmap.data.items.map((item, i) => (
                <RoadmapStep key={item.id} item={item} order={i + 1} jobId={jobId} />
              ))}
            </ol>
          )}
        </>
      )}
    </>
  );
}

function RoadmapStep({ item, order, jobId }: { item: RoadmapItem; order: number; jobId: string | null }) {
  const toast = useToast();
  const update = useUpdateRoadmapItem(jobId);
  const done = item.status === 'COMPLETED';

  function toggle() {
    update.mutate(
      { id: item.id, status: done ? 'IN_PROGRESS' : 'COMPLETED' },
      {
        onSuccess: () => toast(done ? `Đã chuyển "${item.skillName}" về đang học.` : `Đã học xong "${item.skillName}".`, 'success'),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <li>
      <ScCard className={cn('p-4 sm:p-5', done && 'bg-sc-success-bg/30')}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold',
                done ? 'bg-sc-success-text text-white' : 'bg-sc-primary text-white',
              )}
            >
              {done ? <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} /> : order}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-sc-ink">{item.skillName}</h3>
                <ScBadge kind="neutral" className={item.priority <= 2 ? 'border-sc-danger-text text-sc-danger-text' : undefined}>
                  {priorityLabel(item.priority)}
                </ScBadge>
                <ScBadge kind="match" icon={<Clock className="h-3 w-3" />}>
                  Tuần {item.weekFrom}
                  {item.weekTo !== item.weekFrom ? ` – ${item.weekTo}` : ''}
                </ScBadge>
                {item.status === 'IN_PROGRESS' && <ScBadge kind="neutral" icon={null}>Đang học</ScBadge>}
              </div>
              {item.learningGuidance && <p className="mt-1 text-xs text-sc-muted">{item.learningGuidance}</p>}
              <p className="mt-2 flex items-center gap-1.5 text-xs text-sc-ink">
                <BookOpen className="h-3.5 w-3.5 text-sc-primary" strokeWidth={1.8} />
                Mức hiện tại {item.currentLevel ?? 0}/5 → cần {item.targetLevel}/5
                {item.demandCount > 1 ? ` · ${item.demandCount} tin yêu cầu` : ''}
              </p>
            </div>
          </div>
          <ScButton
            variant={done ? 'outline' : 'primary'}
            className="shrink-0 px-4 py-2 text-xs"
            onClick={toggle}
            disabled={update.isPending}
          >
            {done ? 'Học lại' : 'Đã học'}
          </ScButton>
        </div>
      </ScCard>
    </li>
  );
}
