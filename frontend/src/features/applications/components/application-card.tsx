'use client';

import Link from 'next/link';
import { Building2, CalendarClock, MapPin, Wallet } from 'lucide-react';
import { StatusBadge } from '@/components/feedback/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { matchTone } from '@/utils/match';
import type { MyApplication } from '../types';
import { canWithdraw, latestNote, PROGRESS_STEPS, progressStep } from '../utils/status';

interface Props {
  application: MyApplication;
  onWithdraw: (application: MyApplication) => void;
}

/** One application in the student's list (Figma frame 8, items 4–7). */
export function ApplicationCard({ application: app, onWithdraw }: Props) {
  const note = latestNote(app);
  const location = app.job.isRemote ? `${app.job.location} · Remote` : app.job.location;

  return (
    <article className="rounded-card border border-border bg-surface p-5 shadow-subtle">
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-light text-primary">
            <Building2 className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-main">{app.job.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="font-medium text-slate-700">{app.job.company.name}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                {location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5" strokeWidth={1.5} />
                {formatSalaryRange(app.job.salaryMin, app.job.salaryMax)}
              </span>
              <span>Nộp ngày {formatDate(app.appliedAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {app.matchScore != null && (
            <Badge tone={matchTone(app.matchScore)}>{app.matchScore}% phù hợp</Badge>
          )}
          <StatusBadge kind="application" status={app.status} />
        </div>
      </header>

      {app.status !== 'WITHDRAWN' && <ProgressBar step={progressStep(app.status)} rejected={app.status === 'REJECTED'} />}

      {note && (
        <div className="mt-4 flex items-start gap-2 rounded-control bg-primary-light px-4 py-2.5 text-sm text-navy-800">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <p className="whitespace-pre-line">{note}</p>
        </div>
      )}

      <footer className="mt-4 flex items-center gap-2">
        <Link
          href={`/jobs?q=${encodeURIComponent(app.job.title)}`}
          className="inline-flex min-h-[32px] items-center rounded-full border border-border px-3.5 text-xs font-medium text-muted transition-colors hover:bg-slate-50 hover:text-main"
        >
          Xem tin tuyển dụng
        </Link>
        {canWithdraw(app.status) && (
          <Button variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={() => onWithdraw(app)}>
            Rút đơn
          </Button>
        )}
      </footer>
    </article>
  );
}

function ProgressBar({ step, rejected }: { step: number; rejected: boolean }) {
  return (
    <ol className="mt-5 grid grid-cols-4" aria-label="Tiến trình hồ sơ">
      {PROGRESS_STEPS.map((label, i) => {
        const reached = i <= step;
        const isResult = i === PROGRESS_STEPS.length - 1;
        return (
          <li key={label} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={cn('absolute right-1/2 top-[5px] h-0.5 w-full', reached ? 'bg-navy-800' : 'bg-slate-200')}
              />
            )}
            <span
              className={cn(
                'relative z-10 h-3 w-3 rounded-full border-2',
                reached ? 'border-navy-800 bg-navy-800' : 'border-slate-300 bg-surface',
                reached && isResult && rejected && 'border-danger bg-danger',
              )}
            />
            <span className={cn('mt-2 text-xs', reached ? 'font-medium text-main' : 'text-muted')}>
              {isResult && reached ? (rejected ? 'Không phù hợp' : 'Trúng tuyển') : label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
