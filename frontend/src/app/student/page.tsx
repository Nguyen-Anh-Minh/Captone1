'use client';

import Link from 'next/link';
import { CalendarDays, Send, Target } from 'lucide-react';
import { statusLabel } from '@/components/feedback/status-badge';
import { useMyApplications, useMyInterviews } from '@/features/applications/api/applications-api';
import { useCurrentUser } from '@/features/auth/api/auth-api';
import { useJobs, useSkillGaps } from '@/features/jobs/api/jobs-api';
import { formatSalary } from '@/features/jobs/utils/format';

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

  const upcoming = (interviews.data ?? []).filter(
    (i) => (i.status === 'SCHEDULED' || i.status === 'RESCHEDULED') && new Date(i.scheduledAt).getTime() > Date.now(),
  );
  const inProgress = (apps.data ?? []).filter((a) => a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW' || a.status === 'INTERVIEW');

  const metrics = [
    { label: 'Đơn đang xử lý', value: apps.isSuccess ? inProgress.length : '–', icon: Send, href: '/applications' },
    { label: 'Lịch phỏng vấn sắp tới', value: interviews.isSuccess ? upcoming.length : '–', icon: CalendarDays, href: '/applications' },
    { label: 'Kỹ năng cần học', value: gaps.isSuccess ? gaps.data.length : '–', icon: Target, href: '/roadmap' },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-0.5">
        <h1 className="text-2xl font-extrabold text-slate-900">Xin chào{me.data ? `, ${me.data.fullName}` : ''}!</h1>
        <p className="text-xs text-slate-500">Theo dõi đơn ứng tuyển, lịch phỏng vấn và kỹ năng cần bổ sung.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map((m) => (
          <Link key={m.label} href={m.href} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
              <m.icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-medium text-slate-500">{m.label}</span>
              <span className="mt-0.5 block text-2xl font-extrabold text-slate-900">{m.value}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Việc làm mới đăng</h2>
            <Link href="/jobs" className="text-xs font-semibold text-blue-600 hover:underline">
              Xem tất cả
            </Link>
          </div>
          {jobs.isPending && <p className="text-xs text-slate-500">Đang tải…</p>}
          {jobs.isError && <p className="text-xs text-red-600">{jobs.error.message}</p>}
          {jobs.isSuccess && jobs.data.items.length === 0 && <p className="text-xs text-slate-500">Chưa có tin đang mở.</p>}
          <ul className="space-y-3">
            {jobs.data?.items.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="block rounded-xl border border-slate-100 p-3 transition-all hover:border-slate-200 hover:bg-slate-50/50"
                >
                  <span className="block truncate text-sm font-bold text-slate-900">{job.title}</span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {job.company.name} · {job.isRemote ? 'Remote' : job.location} · {formatSalary(job)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="text-sm font-bold text-slate-900">Kỹ năng còn thiếu</h2>
          {gaps.isPending && <p className="text-xs text-slate-500">Đang tải…</p>}
          {gaps.isError && <p className="text-xs text-slate-500">Chưa có lộ trình học — hãy cập nhật kỹ năng ở Hồ sơ năng lực.</p>}
          {gaps.isSuccess && gaps.data.length === 0 && <p className="text-xs text-slate-500">Bạn đã có đủ kỹ năng các tin đang mở yêu cầu.</p>}
          <div className="space-y-3">
            {gaps.data?.map((s) => (
              <div key={s.skillName} className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                <span className="w-24 shrink-0 truncate">{s.skillName}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#162E6B]" style={{ width: `${s.progress}%` }} />
                </div>
                <span className="w-10 text-right font-mono text-slate-500">{s.progress}%</span>
              </div>
            ))}
          </div>
          <Link href="/roadmap" className="block text-xs font-bold text-blue-600 hover:underline">
            Xem lộ trình học →
          </Link>
        </section>
      </div>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Đơn ứng tuyển gần đây</h2>
          <Link href="/applications" className="text-xs font-semibold text-blue-600 hover:underline">
            Xem tất cả
          </Link>
        </div>
        {apps.isSuccess && apps.data.length === 0 && <p className="text-xs text-slate-500">Bạn chưa nộp đơn nào.</p>}
        <ul className="space-y-2 text-xs text-slate-700">
          {apps.data?.slice(0, 5).map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2">
              <span className="truncate">
                {a.job.title} · {a.job.company.name}
              </span>
              <span className="shrink-0 font-semibold text-slate-500">{statusLabel('application', a.status)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
