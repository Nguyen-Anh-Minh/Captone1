'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight, Briefcase, CalendarClock, CheckCircle2, FilePlus2, Inbox, KanbanSquare, Search, Sparkles, Star, UserPlus, Users,
  type LucideIcon,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { APPLICATION_STATUS_LABEL, ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { CompanyLogoImg } from '@/components/sc/logo';
import { ScPage, ScPanel } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime, formatNumber, initialOf } from '@/utils/format';
import { scoreTone, toneOf } from '@/utils/tone';
import { useEmployerDashboard } from '../api/dashboard-api';
import type { DashboardPeriod, EmployerDashboard as Data } from '../types';

const PERIODS: { days: DashboardPeriod; label: string }[] = [
  { days: 7, label: '7 ngày' }, { days: 30, label: '30 ngày' }, { days: 90, label: '90 ngày' },
];

const JOB_STATUS: Record<string, { label: string; kind: 'success' | 'info' | 'error' | 'neutral' }> = {
  PUBLISHED: { label: 'Đang tuyển', kind: 'success' }, PENDING: { label: 'Chờ duyệt', kind: 'info' },
  REJECTED: { label: 'Bị từ chối', kind: 'error' }, CLOSED: { label: 'Đã đóng', kind: 'neutral' }, DRAFT: { label: 'Nháp', kind: 'neutral' },
};

/** HR Dashboard (MASTER PROMPT HR §7.1): real data from GET /companies/me/dashboard. AI scores are advisory only. */
export function EmployerDashboard() {
  const [days, setDays] = useState<DashboardPeriod>(30);
  const query = useEmployerDashboard(days);

  if (query.isPending) return <ScPage><LoadingSkeleton rows={4} className="[&>div]:h-32" /></ScPage>;
  if (query.isError) return <ScPage><ErrorState message={query.error.message} onRetry={() => query.refetch()} /></ScPage>;
  const d = query.data;

  return (
    <ScPage className={cn('space-y-6', query.isFetching && 'opacity-90')}>
      <Hero data={d} days={days} onDays={setDays} />
      <Kpis data={d} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Timeline data={d} />
        <Funnel data={d} />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RecentJobs data={d} />
        <QuickActions />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <TopCandidates data={d} />
        <Interviews data={d} />
        <Activity data={d} />
      </div>
      <p className="text-center text-[12px] text-sc-muted">
        Điểm phù hợp là gợi ý của AI để hỗ trợ ra quyết định, không tự động loại ứng viên. &quot;Phù hợp&quot; = điểm từ {d.goodFitScore}% trở lên.
      </p>
    </ScPage>
  );
}

function Hero({ data, days, onDays }: { data: Data; days: DashboardPeriod; onDays: (d: DashboardPeriod) => void }) {
  const c = data.company;
  const verified = c.verificationStatus === 'VERIFIED';
  return (
    <ScCard className="relative overflow-hidden p-6 sm:p-7">
      <div aria-hidden="true" className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sc-surface/60" />
      <div aria-hidden="true" className="absolute -bottom-24 right-32 h-44 w-44 rounded-full bg-sc-tone-indigo-bg/70" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          {c.logoUrl
            ? <CompanyLogoImg src={c.logoUrl} alt={c.name} className="h-16 w-16 shrink-0" />
            : <span className={cn('flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-[22px] font-extrabold', toneOf(c.name))}>{initialOf(c.name)}</span>}
          <div className="min-w-0">
            <p className="text-[14px] text-sc-muted">Xin chào, nhà tuyển dụng 👋</p>
            <h1 className="truncate text-[24px] font-bold text-sc-primary sm:text-[26px]">{c.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
              {c.industry && <span className="text-sc-muted">{c.industry}</span>}
              <ScBadge kind={verified ? 'success' : 'info'} icon={null}>{verified ? 'Đã xác minh' : 'Chờ xác minh'}</ScBadge>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Khoảng thời gian" className="flex rounded-[10px] border border-sc-line bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.days} type="button" onClick={() => onDays(p.days)} aria-pressed={days === p.days}
                className={cn('h-8 rounded-lg px-3 text-[13px] font-semibold transition-colors',
                  days === p.days ? 'bg-sc-primary text-white' : 'text-sc-primary hover:bg-sc-surface/60')}
              >
                {p.label}
              </button>
            ))}
          </div>
          <ScButton href="/employer/jobs/new" leftIcon={<FilePlus2 className="h-4 w-4" />}>Tạo tin tuyển dụng</ScButton>
        </div>
      </div>
    </ScCard>
  );
}

function Kpis({ data }: { data: Data }) {
  const k = data.kpis;
  const tiles: { label: string; value: number; hint: string; icon: LucideIcon; href: string; tone: string }[] = [
    { label: 'Tin đang tuyển', value: k.openJobs, hint: k.pendingJobs ? `${k.pendingJobs} tin chờ duyệt` : `${k.totalJobs} tin đã tạo`, icon: Briefcase, href: '/employer/jobs', tone: 'bg-sc-tone-blue-bg text-sc-tone-blue-text' },
    { label: 'Tổng ứng viên', value: k.totalApplications, hint: `${k.awaitingReview} hồ sơ chờ xem`, icon: Users, href: '/employer/applicants', tone: 'bg-sc-tone-indigo-bg text-sc-tone-indigo-text' },
    { label: 'Ứng viên mới', value: k.newApplications, hint: `trong ${data.period.days} ngày`, icon: UserPlus, href: '/employer/applicants?status=SUBMITTED', tone: 'bg-sc-tone-teal-bg text-sc-tone-teal-text' },
    { label: 'Ứng viên phù hợp', value: k.goodFitApplications, hint: `điểm ≥ ${data.goodFitScore}%, ${data.period.days} ngày`, icon: Sparkles, href: '/employer/ranking', tone: 'bg-sc-tone-violet-bg text-sc-tone-violet-text' },
    { label: 'Lịch phỏng vấn', value: k.upcomingInterviews, hint: 'sắp diễn ra', icon: CalendarClock, href: '/employer/interviews', tone: 'bg-sc-tone-amber-bg text-sc-tone-amber-text' },
    { label: 'Đã tuyển', value: k.hired, hint: 'ứng viên đã nhận', icon: CheckCircle2, href: '/employer/applicants?status=ACCEPTED', tone: 'bg-sc-tone-green-bg text-sc-tone-green-text' },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      {tiles.map(({ label, value, hint, icon: Icon, href, tone }) => (
        <Link key={label} href={href} className="group">
          <ScCard hoverable className="h-full p-4 transition-transform group-hover:-translate-y-0.5">
            <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tone)}>
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p className="mt-3 text-[13px] text-sc-muted">{label}</p>
            <p className="text-[28px] font-extrabold leading-tight text-sc-primary">{formatNumber(value)}</p>
            <p className="mt-0.5 truncate text-[12px] text-sc-muted">{hint}</p>
          </ScCard>
        </Link>
      ))}
    </div>
  );
}

function Timeline({ data }: { data: Data }) {
  const points = data.timeline.map((p) => ({ ...p, label: p.day.slice(8, 10) + '/' + p.day.slice(5, 7) }));
  const total = points.reduce((s, p) => s + p.count, 0);
  return (
    <ScPanel title="Ứng viên theo thời gian" description={`${formatNumber(total)} hồ sơ trong ${data.period.days} ngày`}>
      {total === 0 ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title="Chưa có hồ sơ trong khoảng này" description="Thử chọn khoảng thời gian dài hơn." />
      ) : (
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="hrArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#153178" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#153178" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#E0E0E0" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6F779C' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6F779C' }} tickLine={false} axisLine={false} width={40} />
              <Tooltip formatter={(v: number) => [`${v} hồ sơ`, 'Ứng viên']} labelFormatter={(l) => `Ngày ${l}`}
                contentStyle={{ borderRadius: 12, border: '1px solid #E0E0E0', fontSize: 12 }} />
              <Area type="monotone" dataKey="count" stroke="#153178" strokeWidth={2.2} fill="url(#hrArea)" activeDot={{ r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ScPanel>
  );
}

function Funnel({ data }: { data: Data }) {
  const f = data.funnel;
  const steps = [
    { label: 'Ứng tuyển', value: f.applied, bar: 'bg-sc-primary' },
    { label: 'Đã xem xét', value: f.reviewed, bar: 'bg-[#2D4FA8]' },
    { label: 'Phỏng vấn', value: f.interviewed, bar: 'bg-[#4A6FCB]' },
    { label: 'Đã tuyển', value: f.hired, bar: 'bg-sc-success-text' },
  ];
  const max = Math.max(f.applied, 1);
  return (
    <ScPanel title="Phễu tuyển dụng" description={`Hồ sơ nhận trong ${data.period.days} ngày, tính theo giai đoạn đã đạt`}>
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const prev = i === 0 ? null : steps[i - 1].value;
          const rate = prev ? Math.round((s.value / prev) * 100) : null;
          return (
            <li key={s.label}>
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="font-semibold text-sc-ink">{s.label}</span>
                <span className="text-sc-muted">
                  <b className="text-sc-primary">{formatNumber(s.value)}</b>{rate != null && ` · ${rate}% từ bước trước`}
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-sc-page">
                {s.value > 0 && <div className={cn('h-full rounded-full transition-[width] duration-500', s.bar)} style={{ width: `${(s.value / max) * 100}%` }} />}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[12px] text-sc-muted">Từ chối: <b className="text-sc-danger-text">{formatNumber(f.rejected)}</b></p>
    </ScPanel>
  );
}

function RecentJobs({ data }: { data: Data }) {
  return (
    <ScPanel title="Tin tuyển dụng gần đây" actions={<MoreLink href="/employer/jobs">Tất cả tin</MoreLink>}>
      {data.recentJobs.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-6 w-6" />} title="Chưa có tin tuyển dụng" description="Tạo tin đầu tiên để bắt đầu nhận hồ sơ."
          action={<ScButton href="/employer/jobs/new">Tạo tin tuyển dụng</ScButton>} />
      ) : (
        <ul className="divide-y divide-sc-line">
          {data.recentJobs.map((j) => {
            const st = JOB_STATUS[j.status] ?? { label: j.status, kind: 'neutral' as const };
            return (
              <li key={j.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/employer/applicants?jobId=${j.id}`} className="block truncate text-[15px] font-semibold text-sc-ink hover:text-sc-primary">{j.title}</Link>
                  <p className="text-[12px] text-sc-muted">{j.field} · đăng {formatDate(j.publishedAt ?? j.createdAt)}{j.expiresAt ? ` · hạn ${formatDate(j.expiresAt)}` : ''}</p>
                </div>
                <div className="flex items-center gap-4 text-center text-[12px] text-sc-muted">
                  <Metric value={j.applicationCount} label="ứng viên" />
                  <Metric value={j.newApplicationCount} label="mới" />
                  <Metric value={j.goodFitCount} label="phù hợp" />
                </div>
                <ScBadge kind={st.kind} icon={null}>{st.label}</ScBadge>
              </li>
            );
          })}
        </ul>
      )}
    </ScPanel>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return <span><b className="block text-[16px] text-sc-primary">{formatNumber(value)}</b>{label}</span>;
}

function QuickActions() {
  const actions: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
    { href: '/employer/jobs/new', label: 'Tạo tin tuyển dụng', hint: '7 bước, có xem trước', icon: FilePlus2 },
    { href: '/employer/applicants', label: 'Bảng ATS', hint: 'Kéo thả theo giai đoạn', icon: KanbanSquare },
    { href: '/employer/ranking', label: 'AI xếp hạng & so sánh', hint: 'Giải thích từng tiêu chí', icon: Sparkles },
    { href: '/employer/talent', label: 'Tìm kiếm ứng viên', hint: 'Sinh viên đang mở hồ sơ', icon: Search },
  ];
  return (
    <ScPanel title="Thao tác nhanh">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
        {actions.map(({ href, label, hint, icon: Icon }) => (
          <Link key={href} href={href}
            className="group flex items-center gap-3 rounded-xl border border-sc-line bg-white p-3 transition-all hover:border-sc-input-line hover:shadow-[0_6px_18px_rgba(21,49,120,0.10)]">
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', toneOf(label))}>
              <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-sc-ink">{label}</span>
              <span className="block text-[12px] text-sc-muted">{hint}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-sc-muted transition-transform group-hover:translate-x-0.5 group-hover:text-sc-primary" />
          </Link>
        ))}
      </div>
    </ScPanel>
  );
}

function TopCandidates({ data }: { data: Data }) {
  return (
    <ScPanel title="Ứng viên tiềm năng" description="Điểm AI cao nhất, chưa có kết quả" actions={<MoreLink href="/employer/ranking">Xếp hạng</MoreLink>}>
      {data.topCandidates.length === 0 ? (
        <EmptyState icon={<Star className="h-6 w-6" />} title="Chưa có ứng viên được chấm điểm" />
      ) : (
        <ul className="space-y-2.5">
          {data.topCandidates.map((c) => (
            <li key={c.id}>
              <Link href={`/employer/applicants/${c.id}`} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-sc-page">
                <Avatar name={c.fullName} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-sc-ink">{c.fullName ?? 'Ứng viên'}</span>
                  <span className="block truncate text-[12px] text-sc-muted">{c.jobTitle}</span>
                </span>
                <span className={cn('rounded-full px-2.5 py-1 text-[12px] font-bold', scoreTone(c.matchScore).pill)}>{c.matchScore}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ScPanel>
  );
}

function Interviews({ data }: { data: Data }) {
  return (
    <ScPanel title="Lịch phỏng vấn sắp tới" actions={<MoreLink href="/employer/interviews">Lịch</MoreLink>}>
      {data.upcomingInterviews.length === 0 ? (
        <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="Chưa có lịch phỏng vấn" />
      ) : (
        <ul className="space-y-2.5">
          {data.upcomingInterviews.map((i) => {
            const at = new Date(i.scheduledAt);
            return (
              <li key={i.id}>
                <Link href={`/employer/applicants/${i.applicationId}`} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-sc-page">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-sc-surface text-sc-primary">
                    <span className="text-[16px] font-extrabold leading-none">{String(at.getDate()).padStart(2, '0')}</span>
                    <span className="text-[10px] font-semibold uppercase">Th{at.getMonth() + 1}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-sc-ink">{i.candidateName ?? 'Ứng viên'}</span>
                    <span className="block truncate text-[12px] text-sc-muted">{formatDateTime(i.scheduledAt)} · {i.mode === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </ScPanel>
  );
}

function Activity({ data }: { data: Data }) {
  return (
    <ScPanel title="Hoạt động tuyển dụng gần đây">
      {data.activity.length === 0 ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title="Chưa có hoạt động" />
      ) : (
        <ol className="relative space-y-3 border-l border-sc-line pl-4">
          {data.activity.map((a, idx) => (
            <li key={`${a.applicationId}-${a.at}-${idx}`} className="relative">
              <span aria-hidden="true" className={cn('absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white',
                a.kind === 'APPLIED' ? 'bg-sc-primary' : a.toStatus === 'REJECTED' ? 'bg-sc-danger-text' : 'bg-sc-success-text')} />
              <Link href={`/employer/applicants/${a.applicationId}`} className="block text-[13px] text-sc-ink hover:text-sc-primary">
                <b>{a.candidateName ?? 'Ứng viên'}</b>{' '}
                {a.kind === 'APPLIED' ? 'đã ứng tuyển' : <>chuyển sang <ActivityStatus status={a.toStatus} /></>}
                <span className="block truncate text-[12px] text-sc-muted">{a.jobTitle} · {formatDateTime(a.at)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </ScPanel>
  );
}

function ActivityStatus({ status }: { status: Data['activity'][number]['toStatus'] }) {
  return status ? <b>&quot;{APPLICATION_STATUS_LABEL[status]}&quot;</b> : null;
}

function Avatar({ name }: { name: string | null }) {
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-bold', toneOf(name ?? '?'))}>
      {initialOf(name)}
    </span>
  );
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-sc-primary hover:underline">
      {children} <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

