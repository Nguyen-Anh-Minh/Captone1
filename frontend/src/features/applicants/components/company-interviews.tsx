'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CalendarClock, CalendarX, MapPin, Video } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScBadge } from '@/components/sc/badge';
import { ScCard } from '@/components/sc/card';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import { useCompanyInterviews } from '../api/applicants-api';
import { InterviewWeek } from './interview-week';
import type { CompanyInterview } from '../types';
import { applicantHref, INTERVIEW_ACTIVE, INTERVIEW_MODE_LABEL, INTERVIEW_STATUS_LABEL } from '../utils/transitions';

type Tab = 'upcoming' | 'past' | 'cancelled';

/** "Lịch phỏng vấn" of the company on GET /companies/me/interviews; scheduling and cancelling stay on the applicant page. */
export function CompanyInterviews() {
  const query = useCompanyInterviews();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [view, setView] = useState<'list' | 'week'>('list');
  const now = Date.now();

  const groups = useMemo(() => {
    const list = query.data ?? [];
    const upcoming = list.filter((i) => INTERVIEW_ACTIVE(i.status) && new Date(i.scheduledAt).getTime() >= now - 3_600_000);
    const cancelled = list.filter((i) => i.status === 'CANCELLED');
    const past = list.filter((i) => !upcoming.includes(i) && !cancelled.includes(i)).reverse();
    return { upcoming, past, cancelled };
  }, [query.data, now]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'upcoming', label: `Sắp tới (${groups.upcoming.length})` },
    { key: 'past', label: `Đã qua (${groups.past.length})` },
    { key: 'cancelled', label: `Đã huỷ (${groups.cancelled.length})` },
  ];
  const items = groups[tab];

  return (
    <ScPage className="space-y-5">
      <ScPageTitle title="Lịch phỏng vấn" description="Tất cả lịch phỏng vấn của công ty. Đặt, đổi hoặc huỷ lịch trong hồ sơ từng ứng viên." />
      <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="tablist" className={cn('flex gap-2', view === 'week' && 'invisible')}>
        {tabs.map((t) => (
          <button key={t.key} role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={cn('h-9 rounded-[10px] px-4 text-[13px] font-semibold transition-colors',
              tab === t.key ? 'bg-sc-primary text-white' : 'border border-sc-line bg-white text-sc-primary hover:bg-sc-surface/50')}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex rounded-[10px] border border-sc-line bg-white p-0.5" role="group" aria-label="Cách xem">
        {(['list', 'week'] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
            className={cn('h-8 rounded-lg px-3 text-[13px] font-semibold', view === v ? 'bg-sc-primary text-white' : 'text-sc-primary')}>
            {v === 'list' ? 'Danh sách' : 'Lịch tuần'}
          </button>
        ))}
      </div>
      </div>
      {view === 'week' && query.data ? (
        <InterviewWeek items={query.data} />
      ) : query.isPending ? (
        <LoadingSkeleton rows={3} className="[&>div]:h-20" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={tab === 'cancelled' ? <CalendarX className="h-5 w-5" /> : <CalendarClock className="h-5 w-5" />}
          title={tab === 'upcoming' ? 'Không có lịch sắp tới' : 'Không có lịch'}
          description="Mời ứng viên phỏng vấn từ bảng ATS rồi đặt lịch trong hồ sơ ứng viên." />
      ) : (
        <ScCard className="divide-y divide-sc-line">
          {items.map((i) => <InterviewRow key={i.id} item={i} />)}
        </ScCard>
      )}
    </ScPage>
  );
}

function InterviewRow({ item: i }: { item: CompanyInterview }) {
  const d = new Date(i.scheduledAt);
  return (
    <div className="flex flex-wrap items-center gap-4 px-4 py-3.5">
      <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-sc-surface py-1.5 text-sc-primary">
        <span className="text-[11px] font-semibold uppercase">Th{d.getMonth() + 1}</span>
        <span className="text-[20px] font-extrabold leading-none">{d.getDate()}</span>
      </div>
      <div className="min-w-[200px] flex-1">
        <Link href={applicantHref({ id: i.application.id, jobId: i.application.job.id })} className="text-[15px] font-bold text-sc-ink hover:text-sc-primary">
          {i.candidateName ?? 'Ứng viên'}
        </Link>
        <p className="text-[13px] text-sc-muted">{i.application.job.title}</p>
      </div>
      <div className="min-w-[200px] text-[13px] text-sc-ink">
        <p className="font-semibold">{formatDateTime(i.scheduledAt)} · {i.durationMin} phút</p>
        <p className="flex items-center gap-1.5 text-sc-muted">
          {i.mode === 'ONLINE' ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
          {INTERVIEW_MODE_LABEL[i.mode]}{i.locationOrLink ? ` · ${i.locationOrLink}` : ''}
        </p>
      </div>
      <ScBadge kind={i.status === 'CANCELLED' ? 'error' : i.status === 'DONE' ? 'success' : 'info'} icon={null}>{INTERVIEW_STATUS_LABEL[i.status]}</ScBadge>
    </div>
  );
}
