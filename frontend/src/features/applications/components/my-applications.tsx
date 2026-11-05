'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Inbox } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import { useMyApplications, useWithdrawApplication } from '../api/applications-api';
import type { ApplicationFilter, MyApplication } from '../types';
import { countByFilter, matchesFilter } from '../utils/status';
import { ApplicationCard } from './application-card';

const FILTERS: { key: ApplicationFilter; label: string; summary: string }[] = [
  { key: 'ALL', label: 'Tất cả', summary: 'Tổng đơn đã nộp' },
  { key: 'PROCESSING', label: 'Đang xử lý', summary: 'Đang xử lý' },
  { key: 'INTERVIEW', label: 'Mời phỏng vấn', summary: 'Mời phỏng vấn' },
  { key: 'ACCEPTED', label: 'Đã nhận', summary: 'Đã nhận' },
];

/** "Đơn ứng tuyển" screen (Figma frame 8). */
export function MyApplications() {
  const router = useRouter();
  const toast = useToast();
  const query = useMyApplications();
  const withdraw = useWithdrawApplication();
  const [filter, setFilter] = useState<ApplicationFilter>('ALL');
  const [pending, setPending] = useState<MyApplication | null>(null);

  if (query.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-36" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;

  const apps = query.data;
  if (apps.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" strokeWidth={1.5} />}
        title="Bạn chưa nộp đơn ứng tuyển nào"
        description="Tìm việc làm phù hợp với kỹ năng của bạn và ứng tuyển ngay."
        action={
          <Button size="sm" onClick={() => router.push('/jobs')}>
            Tìm việc làm
          </Button>
        }
      />
    );
  }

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
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {FILTERS.map((f) => (
          <div key={f.key} className="rounded-card border border-primary/30 bg-surface px-4 py-4 text-center shadow-subtle">
            <p className="text-sm text-muted">{f.summary}</p>
            <p className="mt-1 text-2xl font-bold text-navy-800">{counts[f.key]}</p>
          </div>
        ))}
      </div>

      <section className="space-y-4 rounded-card border border-border bg-surface/60 p-5">
        <div role="tablist" aria-label="Lọc đơn ứng tuyển" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-full border px-4 py-1.5 text-sm transition-colors cursor-pointer',
                filter === f.key
                  ? 'border-navy-800 bg-navy-800 font-semibold text-white'
                  : 'border-border bg-surface text-muted hover:text-main',
              )}
            >
              {f.label} ({counts[f.key]})
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState title="Không có đơn nào ở mục này" description="Chọn mục khác để xem các đơn còn lại." />
        ) : (
          <div className="space-y-4">
            {visible.map((app) => (
              <ApplicationCard key={app.id} application={app} onWithdraw={setPending} />
            ))}
          </div>
        )}
      </section>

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
    </div>
  );
}
