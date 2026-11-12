'use client';

import Link from 'next/link';
import { statusLabel } from '@/components/feedback/status-badge';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, fitScale } from '@/config/figma-assets';
import { ScStepper } from '@/components/sc/stepper';
import { formatDate, formatSalaryRange } from '@/utils/format';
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
    <div className="rounded-2xl border border-sc-input-line/25 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <CompanyMark name={app.job.company.name} />
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-bold text-sc-title">{app.job.title}</h3>
            <p className="mt-0.5 flex flex-wrap gap-x-5 gap-y-0.5 text-[12px] text-sc-muted">
              <span>{app.job.company.name}</span>
              <span>{location}</span>
              <span>{formatSalaryRange(app.job.salaryMin, app.job.salaryMax)}</span>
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

      {step != null && <ScStepper currentStep={step} failed={app.status === 'REJECTED'} className="mx-auto mt-5 max-w-[640px]" />}

      {note && (
        <p className={`mt-4 whitespace-pre-line rounded-[8px] px-4 py-2.5 text-[13px] leading-relaxed text-sc-ink ${app.status === 'REJECTED' ? 'bg-sc-error-bg/60' : 'bg-sc-info-bg'}`}>
          {note}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/jobs/${app.job.id}`} className="inline-flex h-8 items-center rounded-full border border-sc-line px-4 text-[13px] text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary">
          Xem chi tiết
        </Link>
        {app.canWithdraw && (
          <button
            type="button"
            onClick={() => onWithdraw(app)}
            className="inline-flex h-8 items-center rounded-full border border-sc-line px-4 text-[13px] text-sc-muted transition-colors hover:border-sc-danger-text hover:text-sc-danger-text"
          >
            Rút đơn
          </button>
        )}
      </div>
    </div>
  );
}

/** Figma logo for a known company name, else its initials. */
function CompanyMark({ name }: { name: string }) {
  const logo = companyLogo(name);
  if (logo) return <span className="flex h-12 w-16 shrink-0 items-center justify-center"><FigmaImage image={logo} scale={fitScale(logo, 64, 44)} /></span>;
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sc-surface text-[12px] font-bold text-sc-primary">
      {companyInitials(name)}
    </span>
  );
}
