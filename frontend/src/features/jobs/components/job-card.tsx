import { Building2, MapPin, Banknote, Clock, Check, Bookmark, ArrowUpRight } from 'lucide-react';
import { MatchBadge } from '@/components/ui/match-badge';
import type { JobSummary } from '../types';
import { formatSalary, JOB_TYPE_LABEL } from '../utils/format';
import { cn } from '@/utils/cn';

interface JobCardProps {
  job: JobSummary;
  matchScore?: number;
  matchReason?: string;
  isSaved?: boolean;
  onSaveToggle?: (jobId: string) => void;
  onSelect?: (job: JobSummary, score: number, reason: string) => void;
  className?: string;
}

export function JobCard({
  job,
  matchScore,
  matchReason,
  isSaved = false,
  onSaveToggle,
  onSelect,
  className,
}: JobCardProps) {
  // Generate consistent initial letters for avatar if no logo
  const initials = job.company.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  // Default mock OKF score & reason if not provided
  const score = matchScore ?? ((job.id.charCodeAt(0) % 35) + 65);
  const reason =
    matchReason ||
    `Khớp kỹ năng yêu cầu: ${job.field} · Đạt yêu cầu về trình độ và hình thức làm việc.`;

  return (
    <article
      onClick={() => onSelect?.(job, score, reason)}
      className={cn(
        'group relative rounded-card border border-border bg-surface p-5 transition-all duration-200',
        'hover:border-primary/40 hover:shadow-card hover:bg-white cursor-pointer shadow-subtle',
        className,
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        {/* Left: Company Logo/Monogram + Info */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-border bg-slate-50 text-sm font-bold text-slate-700 tracking-wider select-none shadow-xs group-hover:border-primary/30 group-hover:bg-blue-50/50 transition-colors">
            {initials || <Building2 className="h-5 w-5 text-slate-500" strokeWidth={1.5} />}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-main group-hover:text-primary transition-colors leading-snug">
                {job.title}
              </h3>
              <ArrowUpRight className="h-4 w-4 text-muted/50 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
            </div>
            <p className="text-sm text-muted font-medium truncate">{job.company.name}</p>

            {/* Meta attributes: Type, Location, Salary */}
            <div className="flex flex-wrap items-center gap-y-1.5 gap-x-2.5 text-xs text-muted pt-1">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 font-medium border border-slate-200">
                {JOB_TYPE_LABEL[job.jobType] || job.jobType}
              </span>

              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.5} />
                <span>
                  {job.location}
                  {job.isRemote && ' (Remote)'}
                </span>
              </span>

              <span className="inline-flex items-center gap-1 font-semibold text-main">
                <Banknote className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.5} />
                <span>{formatSalary(job)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right: Match Score Badge & Save Action */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2.5 shrink-0">
          <MatchBadge score={score} />
          {onSaveToggle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSaveToggle(job.id);
              }}
              className={cn(
                'rounded-control p-1.5 text-xs border transition-colors cursor-pointer',
                isSaved
                  ? 'border-blue-200 bg-blue-50 text-primary'
                  : 'border-transparent text-slate-400 hover:text-slate-700 hover:bg-slate-100',
              )}
              title={isSaved ? 'Bỏ lưu tin này' : 'Lưu tin tuyển dụng'}
            >
              <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* 1 line explanation for match (from OKF result) */}
      <div className="mt-3.5 border-t border-slate-100 pt-2.5 flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex items-center gap-1.5 truncate">
          <Check className="h-3.5 w-3.5 text-primary shrink-0" strokeWidth={2} />
          <span className="truncate">
            <strong className="text-main font-medium">Lý do match:</strong> {reason}
          </span>
        </div>
        <span className="text-[11px] text-primary font-medium shrink-0 group-hover:underline">
          Xem & Ứng tuyển &rarr;
        </span>
      </div>
    </article>
  );
}
