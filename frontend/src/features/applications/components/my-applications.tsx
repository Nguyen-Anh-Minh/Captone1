'use client';

import { useState } from 'react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScStat } from '@/components/sc/page';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { useMyApplications, useMyInterviews, useWithdrawApplication } from '../api/applications-api';
import type { ApplicationFilter, MyApplication, MyInterview } from '../types';
import { countByFilter, matchesFilter } from '../utils/status';
import { ApplicationCard } from './application-card';

const TABS: { key: ApplicationFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PROCESSING', label: 'Đang xử lý' },
  { key: 'INTERVIEW', label: 'Mời phỏng vấn' },
  { key: 'ACCEPTED', label: 'Đã nhận' },
  { key: 'REJECTED', label: 'Từ chối' },
];

const STATS: { key: ApplicationFilter; label: string }[] = [
  { key: 'ALL', label: 'Tổng đơn đã nộp' },
  { key: 'PROCESSING', label: 'Đang xử lý' },
  { key: 'INTERVIEW', label: 'Mời phỏng vấn' },
  { key: 'ACCEPTED', label: 'Đã nhận' },
];

/** "Đơn ứng tuyển của tôi" (UI Design Document v1.2, 2.1.13) on GET /applications/me. */
export function MyApplications() {
  const toast = useToast();
  const query = useMyApplications();
  const withdraw = useWithdrawApplication();
  const [filter, setFilter] = useState<ApplicationFilter>('ALL');
  const [pending, setPending] = useState<MyApplication | null>(null);

  if (query.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-32" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;

  const apps = query.data;
  const counts = countByFilter(apps);
  const visible = apps.filter((a) => matchesFilter(a, filter));

  function confirmWithdraw() {
    if (!pending) return;
    withdraw.mutate(pending.id, {
      onSuccess: () => {
        toast('Đã rút đơn ứng tuyển.', 'success');
        setPending(null);
      },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {STATS.map((s) => <ScStat key={s.key} label={s.label} value={counts[s.key]} />)}
      </div>

      <MyInterviews />

      <ScCard className="mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Lọc đơn ứng tuyển">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={filter === t.key}
            onClick={() => setFilter(t.key)}
            className={cn(
              'h-9 cursor-pointer rounded-full border px-4 text-[13px] font-medium transition-colors',
              filter === t.key
                ? 'border-sc-input-line font-semibold text-sc-primary'
                : 'border-sc-line bg-white text-sc-chip-text hover:border-sc-primary hover:text-sc-primary',
            )}
          >
            {t.label} ({counts[t.key]})
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {visible.map((app) => (
          <ApplicationCard key={app.id} application={app} onWithdraw={setPending} />
        ))}

        {visible.length === 0 && (
          <ScCard className="p-8 text-center">
            <p className="text-[15px] font-bold text-sc-ink">
              {apps.length === 0 ? 'Bạn chưa nộp đơn ứng tuyển nào' : 'Chưa có đơn nào ở trạng thái này'}
            </p>
            <p className="mt-1 text-xs text-sc-muted">Khám phá việc làm và nộp đơn ngay hôm nay.</p>
            <ScButton href="/jobs" className="mt-4">
              Xem việc làm
            </ScButton>
          </ScCard>
        )}
      </div>
      </ScCard>

      <ConfirmDialog
        open={pending !== null}
        title="Rút đơn ứng tuyển?"
        message={
          pending
            ? `Bạn sẽ rút đơn vào vị trí "${pending.job.title}" tại ${pending.job.company.name}. Sau khi rút không thể nộp lại cho tin này.`
            : ''
        }
        confirmLabel="Rút đơn"
        danger
        loading={withdraw.isPending}
        onConfirm={confirmWithdraw}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

const INTERVIEW_LABEL: Record<MyInterview['status'], string> = {
  SCHEDULED: 'Đã hẹn',
  RESCHEDULED: 'Đã đổi lịch',
  CANCELLED: 'Đã huỷ',
  DONE: 'Đã phỏng vấn',
};

/** "Lịch phỏng vấn" — GET /students/me/interviews (BE-2). Upcoming first, past ones hidden after 7 days. */
function MyInterviews() {
  const query = useMyInterviews();
  if (query.isPending || query.isError) return null;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const items = query.data
    .filter((i) => new Date(i.scheduledAt).getTime() >= weekAgo)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  if (items.length === 0) return null;

  return (
    <ScCard className="mt-6 p-6">
      <h2 className="text-[18px] font-bold text-sc-primary">Lịch phỏng vấn</h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((i) => (
          <li key={i.id} className="rounded-[10px] bg-sc-info-bg/60 px-4 py-3 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-sc-ink">
                {i.job.title} · {i.company.name}
              </span>
              <span
                className={cn(
                  'rounded-full px-3 py-0.5 text-[12px] font-semibold',
                  i.status === 'CANCELLED' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-success-bg text-sc-success-text',
                )}
              >
                {INTERVIEW_LABEL[i.status]}
              </span>
            </div>
            <p className="mt-1 text-sc-muted">
              {new Date(i.scheduledAt).toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'short' })} · {i.durationMin} phút ·{' '}
              {i.mode === 'ONLINE' ? 'Online' : 'Trực tiếp'}
              {i.locationOrLink && ` · ${i.locationOrLink}`}
            </p>
            {i.note && <p className="mt-1 whitespace-pre-line text-sc-ink">{i.note}</p>}
            {i.cancelReason && <p className="mt-1 text-sc-danger-text">Lý do huỷ: {i.cancelReason}</p>}
          </li>
        ))}
      </ul>
    </ScCard>
  );
}
