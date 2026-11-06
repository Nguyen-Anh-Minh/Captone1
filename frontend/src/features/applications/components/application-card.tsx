'use client';

import Link from 'next/link';
import { CalendarDays, Info } from 'lucide-react';
import { statusLabel } from '@/components/feedback/status-badge';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { ScCard } from '@/components/sc/card';
import { ScStepper } from '@/components/sc/stepper';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import type { MyApplication } from '../types';
import { canWithdraw, companyInitials, latestNote, stepperStep } from '../utils/status';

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
    <ScCard className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="flex flex-1 items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-sc-primary text-[11px] font-extrabold text-white">
            {companyInitials(app.job.company.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-sc-ink">{app.job.title}</h3>
              <ScBadge kind={applicationBadgeKind(app.status)} icon={null}>
                {statusLabel('application', app.status)}
              </ScBadge>
              {app.matchScore != null && <ScMatchBadge score={app.matchScore} suffix="phù hợp" />}
            </div>
            <p className="mt-1 text-xs text-sc-muted">
              {app.job.company.name} · {location} · {formatSalaryRange(app.job.salaryMin, app.job.salaryMax)}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-sc-muted">
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} />
              Nộp ngày {formatDate(app.appliedAt)}
            </p>

            {note && (
              <div className="mt-3 flex items-start gap-2 rounded-[8px] bg-sc-surface/40 p-3 text-xs leading-relaxed text-sc-ink">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" strokeWidth={1.8} />
                <span className="whitespace-pre-line">{note}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 lg:w-80">
          {step != null && <ScStepper currentStep={step} className="w-full max-w-[300px]" />}
          <div className="flex items-center gap-4">
            <Link
              href={`/jobs/${app.job.id}`}
              className="text-[13px] font-semibold text-sc-primary underline-offset-2 hover:underline"
            >
              Xem chi tiết →
            </Link>
            {canWithdraw(app.status) && (
              <button
                type="button"
                onClick={() => onWithdraw(app)}
                className="cursor-pointer text-[13px] font-semibold text-sc-danger-text underline-offset-2 hover:underline"
              >
                Rút đơn
              </button>
            )}
          </div>
        </div>
      </div>
    </ScCard>
  );
}
