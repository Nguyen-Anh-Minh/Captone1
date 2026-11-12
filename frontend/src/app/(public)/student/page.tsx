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
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pb-24 pt-8 sm:px-6">
      <div className="space-y-0.5">
        <h1 className="text-[26px] font-bold text-sc-primary">Xin chào{me.data ? `, ${me.data.fullName}` : ''}!</h1>
        <p className="text-xs text-sc-muted">Theo dõi đơn ứng tuyển, lịch phỏng vấn và kỹ năng cần bổ sung.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map((m) => (
          <Link key={m.label} href={m.href} className="flex items-center gap-4 rounded-2xl border border-sc-input-line/25 bg-white p-6 hover:border-sc-input-line/50">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sc-info-bg text-sc-primary">
              <m.icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-medium text-sc-muted">{m.label}</span>
              <span className="mt-0.5 block text-[26px] font-bold text-sc-primary">{m.value}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-sc-input-line/25 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-sc-line pb-3">
            <h2 className="text-[18px] font-bold text-sc-primary">Việc làm mới đăng</h2>
            <Link href="/jobs" className="text-xs font-semibold text-sc-primary hover:underline">
              Xem tất cả
            </Link>
          </div>
          {jobs.isPending && <p className="text-xs text-sc-muted">Đang tải…</p>}
          {jobs.isError && <p className="text-xs text-sc-danger-text">{jobs.error.message}</p>}
          {jobs.isSuccess && jobs.data.items.length === 0 && <p className="text-xs text-sc-muted">Chưa có tin đang mở.</p>}
          <ul className="space-y-3">
            {jobs.data?.items.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="block rounded-xl border border-sc-line p-3 transition-all hover:border-sc-input-line/25 hover:bg-sc-page"
                >
                  <span className="block truncate text-[18px] font-bold text-sc-primary">{job.title}</span>
                  <span className="block truncate text-[11px] text-sc-muted">
                    {job.company.name} · {job.isRemote ? 'Remote' : job.location} · {formatSalary(job)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-2xl border border-sc-input-line/25 bg-white p-6 lg:col-span-5">
          <h2 className="text-[18px] font-bold text-sc-primary">Kỹ năng còn thiếu</h2>
          {gaps.isPending && <p className="text-xs text-sc-muted">Đang tải…</p>}
          {gaps.isError && <p className="text-xs text-sc-muted">Chưa có lộ trình học — hãy cập nhật thông tin ở Hồ sơ.</p>}
          {gaps.isSuccess && gaps.data.length === 0 && <p className="text-xs text-sc-muted">Bạn đã có đủ kỹ năng các tin đang mở yêu cầu.</p>}
          <div className="space-y-3">
            {gaps.data?.map((s) => (
              <div key={s.skillName} className="flex items-center gap-3 text-xs font-semibold text-sc-ink">
                <span className="w-24 shrink-0 truncate">{s.skillName}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sc-line">
                  <div className="h-full rounded-full bg-sc-primary" style={{ width: `${s.progress}%` }} />
                </div>
                <span className="w-10 text-right font-mono text-sc-muted">{s.progress}%</span>
              </div>
            ))}
          </div>
          <Link href="/roadmap" className="block text-xs font-bold text-sc-primary hover:underline">
            Xem lộ trình học →
          </Link>
        </section>
      </div>

      <section className="space-y-3 rounded-2xl border border-sc-input-line/25 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-sc-primary">Đơn ứng tuyển gần đây</h2>
          <Link href="/applications" className="text-xs font-semibold text-sc-primary hover:underline">
            Xem tất cả
          </Link>
        </div>
        {apps.isSuccess && apps.data.length === 0 && <p className="text-xs text-sc-muted">Bạn chưa nộp đơn nào.</p>}
        <ul className="space-y-2 text-xs text-sc-ink">
          {apps.data?.slice(0, 5).map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2">
              <span className="truncate">
                {a.job.title} · {a.job.company.name}
              </span>
              <span className="shrink-0 font-semibold text-sc-muted">{statusLabel('application', a.status)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
