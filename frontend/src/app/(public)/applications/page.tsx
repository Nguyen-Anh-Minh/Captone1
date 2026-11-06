'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Info } from 'lucide-react';
import { ScMatchBadge, ScStatusBadge, type ApplicationStatus } from '@/components/sc/badge';
import { ScCard } from '@/components/sc/card';
import { ScFab } from '@/components/sc/fab';
import { ScStepper } from '@/components/sc/stepper';

/**
 * FE-1 — My Applications theo UI Design Document v1.2, mục 2.1.13:
 * 1. 4 thẻ thống kê (Tổng đơn 5 / Đang xử lý 2 / Mời phỏng vấn 1 / Đã nhận 1)
 * 2. Tab lọc pill: Tất cả (5), Đang xử lý (2)…
 * 3. Thẻ đơn: logo, tên việc, lương, ngày nộp, % phù hợp, badge trạng thái
 * 4. Stepper 4 bước "Đã nộp → Xem → Phỏng vấn → Kết quả" + ghi chú của NTD
 * 5. "Xem chi tiết". Floating button Trợ lý AI + Footer (qua layout).
 * Dữ liệu minh hoạ phía client (API applications thuộc sprint sau).
 */

interface ApplicationItem {
  id: string;
  title: string;
  company: string;
  abbr: string;
  logoBg: string;
  salary: string;
  appliedAt: string;
  match: number;
  status: ApplicationStatus;
  /** Bước hiện tại của stepper (1..4) */
  step: number;
  note?: string;
}

const DEMO_APPLICATIONS: ApplicationItem[] = [
  {
    id: 'app-fpt-it',
    title: 'IT Support',
    company: 'FPT Software',
    abbr: 'FPT',
    logoBg: 'bg-[#0F4C81]',
    salary: '8 – 12 triệu',
    appliedAt: '20/10/2026',
    match: 93,
    status: 'INTERVIEW',
    step: 3,
    note: 'Nhà tuyển dụng đã đặt lịch phỏng vấn lúc 14:00 ngày 28/10/2026 tại văn phòng Đà Nẵng.',
  },
  {
    id: 'app-vng-tester',
    title: 'Software Tester',
    company: 'VNG Corporation',
    abbr: 'VNG',
    logoBg: 'bg-[#A50034]',
    salary: '10 – 15 triệu',
    appliedAt: '18/10/2026',
    match: 50,
    status: 'UNDER_REVIEW',
    step: 2,
    note: 'Hồ sơ của bạn đang được nhà tuyển dụng xem xét.',
  },
  {
    id: 'app-tma-ba',
    title: 'Business Analyst',
    company: 'TMA Solutions',
    abbr: 'TMA',
    logoBg: 'bg-[#0284C7]',
    salary: '12 – 18 triệu',
    appliedAt: '12/10/2026',
    match: 33,
    status: 'ACCEPTED',
    step: 4,
    note: 'Chúc mừng! Bạn đã nhận được thư mời thực tập. Kiểm tra email để xác nhận.',
  },
  {
    id: 'app-cmc-fe',
    title: 'Frontend Developer Intern',
    company: 'CMC Corporation',
    abbr: 'CMC',
    logoBg: 'bg-[#1D4ED8]',
    salary: '6 – 9 triệu',
    appliedAt: '05/10/2026',
    match: 66,
    status: 'REJECTED',
    step: 4,
    note: 'Hồ sơ chưa phù hợp với vị trí lần này. Đừng nản — xem lộ trình học để bổ sung kỹ năng nhé!',
  },
  {
    id: 'app-nash-da',
    title: 'Data Analyst Intern',
    company: 'NashTech',
    abbr: 'NASH',
    logoBg: 'bg-[#15803D]',
    salary: '7 – 11 triệu',
    appliedAt: '01/10/2026',
    match: 67,
    status: 'SUBMITTED',
    step: 1,
  },
];

const STATUS_ORDER: (ApplicationStatus | 'ALL')[] = ['ALL', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED'];

const STATUS_TAB_LABEL: Record<string, string> = {
  ALL: 'Tất cả',
  UNDER_REVIEW: 'Đang xử lý',
  INTERVIEW: 'Mời phỏng vấn',
  ACCEPTED: 'Đã nhận',
  REJECTED: 'Từ chối',
};

export default function ApplicationsPage() {
  const [tab, setTab] = useState<ApplicationStatus | 'ALL'>('ALL');

  const counts = {
    ALL: DEMO_APPLICATIONS.length,
    // "Đang xử lý" gồm cả đơn vừa nộp (SUBMITTED) và đang xem xét (UNDER_REVIEW) — đúng stat mục 2.1.13.1
    UNDER_REVIEW: DEMO_APPLICATIONS.filter((a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED').length,
    INTERVIEW: DEMO_APPLICATIONS.filter((a) => a.status === 'INTERVIEW').length,
    ACCEPTED: DEMO_APPLICATIONS.filter((a) => a.status === 'ACCEPTED').length,
    REJECTED: DEMO_APPLICATIONS.filter((a) => a.status === 'REJECTED').length,
  };

  const stats = [
    { label: 'Tổng đơn đã nộp', value: counts.ALL },
    { label: 'Đang xử lý', value: counts.UNDER_REVIEW },
    { label: 'Mời phỏng vấn', value: counts.INTERVIEW },
    { label: 'Đã nhận', value: counts.ACCEPTED },
  ];

  const list =
    tab === 'ALL'
      ? DEMO_APPLICATIONS
      : tab === 'UNDER_REVIEW'
        ? DEMO_APPLICATIONS.filter((a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED')
        : DEMO_APPLICATIONS.filter((a) => a.status === tab);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-sc-ink">Đơn ứng tuyển của tôi</h1>

      {/* 4 thẻ thống kê (mục 2.1.13.1) */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {stats.map((s) => (
          <ScCard key={s.label} className="p-4">
            <span className="block text-xs font-medium text-sc-muted">{s.label}</span>
            <span className="mt-1 block text-3xl font-extrabold text-sc-primary">{s.value}</span>
          </ScCard>
        ))}
      </div>

      {/* Tab lọc pill (mục 2.1.13.2) */}
      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Lọc đơn ứng tuyển">
        {STATUS_ORDER.map((st) => (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={tab === st}
            onClick={() => setTab(st)}
            className={`cursor-pointer rounded-[16px] border-[0.5px] px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === st
                ? 'border-sc-primary bg-sc-primary text-white'
                : 'border-sc-chip-text bg-white text-sc-chip-text hover:border-sc-primary hover:text-sc-primary'
            }`}
          >
            {STATUS_TAB_LABEL[st]} ({counts[st as keyof typeof counts]})
          </button>
        ))}
      </div>

      {/* Danh sách đơn (mục 2.1.13.3–9) */}
      <div className="mt-5 space-y-3.5">
        {list.map((a) => (
          <ScCard key={a.id} className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="flex flex-1 items-start gap-3">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] ${a.logoBg} text-[11px] font-extrabold text-white`}>
                  {a.abbr}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-sc-ink">{a.title}</h3>
                    <ScStatusBadge status={a.status} />
                    <ScMatchBadge score={a.match} suffix="phù hợp" />
                  </div>
                  <p className="mt-1 text-xs text-sc-muted">
                    {a.company} · {a.salary}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-sc-muted">
                    <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} />
                    Nộp ngày {a.appliedAt}
                  </p>

                  {a.note && (
                    <div className="mt-3 flex items-start gap-2 rounded-[8px] bg-sc-surface/40 p-3 text-xs leading-relaxed text-sc-ink">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" strokeWidth={1.8} />
                      <span>{a.note}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-start justify-between gap-3 lg:w-80">
                <ScStepper currentStep={a.step} className="w-full max-w-[300px]" />
                <Link
                  href="/applications"
                  className="text-[13px] font-semibold text-sc-primary underline-offset-2 hover:underline"
                >
                  Xem chi tiết →
                </Link>
              </div>
            </div>
          </ScCard>
        ))}

        {list.length === 0 && (
          <ScCard className="p-8 text-center">
            <p className="text-sm font-bold text-sc-ink">Chưa có đơn nào ở trạng thái này</p>
            <p className="mt-1 text-xs text-sc-muted">Khám phá việc làm và nộp đơn ngay hôm nay.</p>
            <Link
              href="/jobs"
              className="mt-4 inline-block rounded-[4px] bg-sc-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sc-primary-hover"
            >
              Xem việc làm
            </Link>
          </ScCard>
        )}
      </div>

      <ScFab />
    </div>
  );
}
