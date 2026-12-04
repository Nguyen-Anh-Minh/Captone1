'use client';

import Link from 'next/link';
import { statusLabel } from '@/components/feedback/status-badge';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, fitScale } from '@/config/figma-assets';
import { ScStepper } from '@/components/sc/stepper';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { formatSalaryShort } from '@/features/jobs/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import type { MyApplication } from '../types';
import { companyInitials, latestNote, stepperStep } from '../utils/status';

interface Props {
  application: MyApplication;
  onWithdraw: (application: MyApplication) => void;
}

/** One application in "Đơn ứng tuyển của tôi" (UI Design Document v1.2, 2.1.13.3–9). */
export function ApplicationCard({ application: app, onWithdraw }: Props) {
  const note = latestNote(app);
  const step = stepperStep(app.status);
  const location = app.job.isRemote ? `${app.job.location} · Remote` : app.job.location;

  return (
    <article className="rounded-2xl bg-white p-5 shadow-subtle ring-1 ring-slate-200 transition-shadow duration-std ease-sc-out hover:shadow-card sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <CompanyMark name={app.job.company.name} />
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-semibold text-slate-900">
              <Link href={`/jobs/${app.job.id}`} className="hover:text-sc-primary">{app.job.title}</Link>
            </h3>
            <p className="mt-0.5 truncate text-[14px] text-slate-600">{app.job.company.name}</p>
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-slate-500">
              <span>{location}</span>
              <span title={formatSalaryRange(app.job.salaryMin, app.job.salaryMax)}>{formatSalaryShort({ salaryMin: app.job.salaryMin, salaryMax: app.job.salaryMax })}</span>
              <span>Nộp ngày {formatDate(app.appliedAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {app.matchScore != null && <ScMatchBadge score={app.matchScore} suffix="phù hợp" />}
          <ScBadge kind={applicationBadgeKind(app.status)} icon={null}>
            {statusLabel('application', app.status)}
          </ScBadge>
        </div>
      </div>

      {step != null && <ScStepper currentStep={step} failed={app.status === 'REJECTED'} className="mx-auto mt-6 max-w-[720px]" />}

      {note && (
        <p className={`mt-5 whitespace-pre-line rounded-xl px-4 py-3 text-[14px] leading-relaxed text-slate-700 ${app.status === 'REJECTED' ? 'bg-sc-error-bg/60' : 'bg-slate-50'}`}>
          {note}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
        {app.canWithdraw && (
          <button type="button" onClick={() => onWithdraw(app)}
            className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-slate-500 transition-colors duration-fast hover:bg-sc-error-bg hover:text-sc-danger-text">
            Rút đơn
          </button>
        )}
        <Link href={`/jobs/${app.job.id}`}
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-4 text-[13px] font-semibold text-slate-700 transition-colors duration-fast hover:border-sc-primary hover:text-sc-primary">
          Xem tin tuyển dụng
        </Link>
      </div>
    </article>
  );
}

/** Figma logo for a known company name, else its initials. */
function CompanyMark({ name }: { name: string }) {
  const logo = companyLogo(name);
  if (logo) return <span className="flex h-12 w-16 shrink-0 items-center justify-center"><FigmaImage image={logo} scale={fitScale(logo, 64, 44)} /></span>;
  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sc-info-bg text-[13px] font-bold text-sc-primary">
      {companyInitials(name)}
    </span>
  );
}
