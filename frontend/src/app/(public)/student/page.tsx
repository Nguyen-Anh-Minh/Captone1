'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarDays, ChevronRight, FileText, Heart, Send, Sparkles, Star, Target } from 'lucide-react';
import { useMyApplications, useMyInterviews } from '@/features/applications/api/applications-api';
import { useCurrentUser } from '@/features/auth/api/auth-api';
import { useJobs, useRecommendedJobs, useSavedJobs, useSkillGaps } from '@/features/jobs/api/jobs-api';
import { SavedJobsCompact } from '@/features/jobs/components/saved-jobs';
import { ScStatusBadge } from '@/components/sc/badge';
import { scoreTone, toneOf } from '@/utils/tone';
import { formatSalary, formatSalaryShort, displayLocation } from '@/features/jobs/utils/format';

/**
 * Student "Tổng quan" — composed from real feature data (no sample numbers):
 * account (GET /auth/me), applications + interviews (BE-2), newest open jobs (GET /jobs),
 * skills to learn (roadmap, BE-1).
 */
export default function StudentDashboardPage() {
  const me = useCurrentUser();
  const apps = useMyApplications();
  const interviews = useMyInterviews();
  const jobs = useJobs({ sort: 'newest', size: 5 });
  const gaps = useSkillGaps(true, 5);
  const rec = useRecommendedJobs(true);
  const saved = useSavedJobs();

  const upcoming = (interviews.data ?? []).filter(
    (i) => (i.status === 'SCHEDULED' || i.status === 'RESCHEDULED') && new Date(i.scheduledAt).getTime() > Date.now(),
  );
  const inProgress = (apps.data ?? []).filter((a) => a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW' || a.status === 'INTERVIEW');

  const metrics = [
    { label: 'Đơn đang xử lý', value: apps.isSuccess ? inProgress.length : '–', icon: Send, href: '/applications' },
    { label: 'Lịch phỏng vấn sắp tới', value: interviews.isSuccess ? upcoming.length : '–', icon: CalendarDays, href: '/applications' },
    { label: 'Việc đã lưu', value: saved.isSuccess ? saved.data.length : '–', icon: Heart, href: '/student/saved' },
    { label: 'Kỹ năng cần học', value: gaps.isSuccess ? gaps.data.length : '–', icon: Target, href: '/roadmap' },
  ];

  const best = rec.data?.items[0]?.score ?? null;

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pb-24 pt-8 sm:px-6">
      {/* ===== Chào + hành động nhanh ===== */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-sc-primary to-sc-bar px-6 py-7 text-white shadow-card sm:px-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-44 w-44 rounded-full bg-white/5" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-[24px] font-bold sm:text-[28px]">Xin chào{me.data ? `, ${me.data.fullName}` : ''}!</h1>
            <p className="mt-1 text-[14px] text-white/80">
              {best != null ? <>Việc phù hợp nhất với CV của bạn hiện đạt <b className="text-white">{best}%</b>.</> : 'Theo dõi đơn ứng tuyển, lịch phỏng vấn và kỹ năng cần bổ sung.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/jobs?tab=match" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-[14px] font-semibold text-sc-primary transition-transform duration-fast hover:-translate-y-0.5 active:translate-y-0">
              <Sparkles className="h-4 w-4" aria-hidden="true" />Việc phù hợp với tôi
            </Link>
            <Link href="/student/cv" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white/15 px-4 text-[14px] font-semibold text-white ring-1 ring-white/30 transition-colors duration-fast hover:bg-white/25">
              <FileText className="h-4 w-4" aria-hidden="true" />Cập nhật CV
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <Link key={m.label} href={m.href}
            className="group flex items-center gap-4 rounded-2xl bg-white p-5 shadow-subtle ring-1 ring-slate-200 transition-[box-shadow,transform] duration-std ease-sc-out hover:-translate-y-0.5 hover:shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sc-info-bg text-sc-primary">
              <m.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-slate-500">{m.label}</span>
              <span className="block text-[26px] font-bold leading-tight text-slate-900">{m.value}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-slate-300 transition-transform duration-fast group-hover:translate-x-0.5 group-hover:text-sc-primary" aria-hidden="true" />
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Panel title="Việc phù hợp nhất với CV" action={{ href: '/jobs?tab=match', label: 'Xem tất cả' }}>
            {rec.isPending && <Rows n={3} />}
            {rec.isSuccess && !rec.data.cvVersionId && (
              <p className="text-[14px] text-slate-500"><Link href="/student/cv" className="font-semibold text-sc-primary hover:underline">Tải CV lên</Link> để nhận gợi ý việc phù hợp.</p>
            )}
            {rec.isSuccess && rec.data.cvVersionId && rec.data.items.length === 0 && <p className="text-[14px] text-slate-500">Chưa có việc đang mở thuộc ngành của bạn.</p>}
            <ul className="divide-y divide-slate-100">
              {rec.data?.items.slice(0, 4).map((r) => (
                <li key={r.job.id}>
                  <Link href={`/jobs/${r.job.id}`} className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                      r.dataSufficiency === 'INSUFFICIENT' ? scoreTone(r.score).pill : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'}`}>
                      {r.overallScore ?? r.score}%
                      {r.dataSufficiency !== 'INSUFFICIENT' && (
                        <Star className="absolute -right-1 -top-1 h-4 w-4 fill-amber-400 text-amber-500 drop-shadow-sm" aria-label="Phù hợp CV" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-slate-900 group-hover:text-sc-primary">{r.job.title}</span>
                      <span className="block truncate text-[13px] text-slate-500">
                        {r.job.companyName}{r.missingSkills.length > 0 && ` · còn thiếu ${r.missingSkills.slice(0, 2).join(', ')}`}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-sc-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Việc làm mới đăng" action={{ href: '/jobs', label: 'Xem tất cả' }}>
            {jobs.isPending && <Rows n={4} />}
            {jobs.isError && <p className="text-[14px] text-sc-danger-text">{jobs.error.message}</p>}
            {jobs.isSuccess && jobs.data.items.length === 0 && <p className="text-[14px] text-slate-500">Chưa có tin đang mở.</p>}
            <ul className="divide-y divide-slate-100">
              {jobs.data?.items.map((job) => (
                <li key={job.id}>
                  <Link href={`/jobs/${job.id}`} className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold ${toneOf(job.company.name)}`}>
                      {job.company.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-slate-900 group-hover:text-sc-primary">{job.title}</span>
                      <span className="block truncate text-[13px] text-slate-500">{job.company.name} · {job.isRemote ? 'Làm từ xa' : displayLocation(job.location)}</span>
                    </span>
                    <span className="hidden shrink-0 text-[13px] font-semibold text-sc-primary sm:block" title={formatSalary(job)}>{formatSalaryShort(job)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Panel title="Việc đã lưu" action={{ href: '/student/saved', label: saved.isSuccess && saved.data.length > 0 ? `Xem tất cả (${saved.data.length})` : 'Xem tất cả' }}>
            <SavedJobsCompact limit={4} />
          </Panel>

          <Panel title="Kỹ năng nên học tiếp" action={{ href: '/roadmap', label: 'Lộ trình học' }}>
            {gaps.isPending && <Rows n={3} />}
            {gaps.isError && <p className="text-[14px] text-slate-500">Chưa có lộ trình học — hãy cập nhật Hồ sơ.</p>}
            {gaps.isSuccess && gaps.data.length === 0 && <p className="text-[14px] text-slate-500">Bạn đã có đủ kỹ năng các tin đang mở yêu cầu.</p>}
            <ul className="space-y-3">
              {gaps.data?.map((s) => (
                <li key={s.skillName}>
                  <div className="flex items-center justify-between gap-3 text-[14px]">
                    <span className="truncate font-medium text-slate-800">{s.skillName}</span>
                    <span className="shrink-0 text-[12px] text-slate-500">{s.progress > 0 ? `Đã học ${s.progress}%` : 'Chưa bắt đầu'}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full origin-left rounded-full bg-sc-primary transition-[width] duration-smooth ease-sc-out" style={{ width: `${s.progress}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-slate-500">% là tiến độ bạn tự đánh dấu trong lộ trình, không phải độ phù hợp.</p>
          </Panel>

          <Panel title="Đơn ứng tuyển gần đây" action={{ href: '/applications', label: 'Xem tất cả' }}>
            {apps.isPending && <Rows n={3} />}
            {apps.isSuccess && apps.data.length === 0 && (
              <p className="text-[14px] text-slate-500">Bạn chưa nộp đơn nào. <Link href="/jobs" className="font-semibold text-sc-primary hover:underline">Tìm việc ngay</Link></p>
            )}
            <ul className="divide-y divide-slate-100">
              {apps.data?.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-slate-900">{a.job.title}</span>
                    <span className="block truncate text-[12px] text-slate-500">{a.job.company.name}</span>
                  </span>
                  <ScStatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-subtle ring-1 ring-slate-200 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-slate-900">{title}</h2>
        {action && <Link href={action.href} className="text-[13px] font-semibold text-sc-primary hover:underline">{action.label} →</Link>}
      </div>
      {children}
    </section>
  );
}

function Rows({ n }: { n: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: n }, (_, i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-slate-100" />)}
    </div>
  );
}
