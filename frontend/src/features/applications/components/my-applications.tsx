'use client';

import { useState } from 'react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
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

  if (query.isPending) return <LoadingSkeleton rows={4} className="mt-6 [&>div]:h-32" />;
  if (query.isError) return <ErrorState className="mt-6" message={query.error.message} onRetry={() => query.refetch()} />;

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
      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {STATS.map((s) => (
          <ScCard key={s.key} className="p-4">
            <span className="block text-xs font-medium text-sc-muted">{s.label}</span>
            <span className="mt-1 block text-3xl font-extrabold text-sc-primary">{counts[s.key]}</span>
          </ScCard>
        ))}
      </div>

      <MyInterviews />

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Lọc đơn ứng tuyển">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={filter === t.key}
            onClick={() => setFilter(t.key)}
            className={cn(
              'cursor-pointer rounded-[16px] border-[0.5px] px-4 py-1.5 text-xs font-medium transition-colors',
              filter === t.key
                ? 'border-sc-primary bg-sc-primary text-white'
                : 'border-sc-chip-text bg-white text-sc-chip-text hover:border-sc-primary hover:text-sc-primary',
            )}
          >
            {t.label} ({counts[t.key]})
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3.5">
        {visible.map((app) => (
          <ApplicationCard key={app.id} application={app} onWithdraw={setPending} />
        ))}

        {visible.length === 0 && (
          <ScCard className="p-8 text-center">
            <p className="text-sm font-bold text-sc-ink">
              {apps.length === 0 ? 'Bạn chưa nộp đơn ứng tuyển nào' : 'Chưa có đơn nào ở trạng thái này'}
            </p>
            <p className="mt-1 text-xs text-sc-muted">Khám phá việc làm và nộp đơn ngay hôm nay.</p>
            <ScButton href="/jobs" className="mt-4">
              Xem việc làm
            </ScButton>
          </ScCard>
        )}
      </div>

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
    <ScCard className="mt-6 p-5">
      <h2 className="text-base font-bold text-sc-ink">Lịch phỏng vấn</h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((i) => (
          <li key={i.id} className="rounded-[8px] border border-sc-line px-4 py-3 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-sc-ink">
                {i.job.title} · {i.company.name}
              </span>
              <span
                className={cn(
                  'rounded-[12px] px-2.5 py-0.5 text-xs font-semibold',
                  i.status === 'CANCELLED' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-surface text-sc-primary',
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
