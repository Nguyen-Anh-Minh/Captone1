import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Badge theo UI Design Document v1.2, mục 2.1.20c (radius 12px):
 * - success: nền #CBEAC7, chữ #5F9864, icon Check
 * - error  : nền #F8DBDB, chữ #D04848
 * - match  : nền #D0E7FF, chữ #153178 (VD: "93% Match", "50% phù hợp")
 * - neutral: nền trắng viền #E0E0E0, chữ #6F779C (VD: "Đang xử lý")
 */
export type ScBadgeKind = 'success' | 'error' | 'match' | 'neutral' | 'info' | 'score';

export function ScBadge({
  kind = 'neutral',
  icon,
  className,
  children,
}: {
  kind?: ScBadgeKind;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const styles: Record<ScBadgeKind, string> = {
    success: 'bg-sc-success-bg text-sc-success-text',
    error: 'bg-sc-error-bg text-sc-danger-text',
    match: 'bg-sc-info-bg text-sc-primary',
    // % phù hợp (Figma: nhãn vàng "50% phù hợp")
    score: 'bg-sc-match-bg text-sc-match-text',
    neutral: 'bg-white text-sc-muted border border-sc-line',
    info: 'bg-sc-info-bg text-sc-primary',
  };

  const defaultIcon = icon ?? (kind === 'success' ? <Check className="h-3 w-3" strokeWidth={2.5} /> : kind === 'error' ? <X className="h-3 w-3" strokeWidth={2.5} /> : null);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold whitespace-nowrap',
        styles[kind],
        className,
      )}
    >
      {defaultIcon}
      {children}
    </span>
  );
}

/** Badge % phù hợp (match) — dùng chung cho job card, candidate card… */
export function ScMatchBadge({ score, suffix = 'Match', className }: { score: number; suffix?: string; className?: string }) {
  return (
    <ScBadge kind="score" icon={null} className={className}>
      {score}% {suffix}
    </ScBadge>
  );
}

/** Trạng thái đơn ứng tuyển / ứng viên → kind badge tương ứng. */
export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Đã nộp',
  UNDER_REVIEW: 'Đang xử lý',
  INTERVIEW: 'Mời phỏng vấn',
  ACCEPTED: 'Đã nhận',
  REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã rút',
};

export function ScStatusBadge({ status }: { status: ApplicationStatus }) {
  const kind: ScBadgeKind =
    status === 'ACCEPTED' || status === 'INTERVIEW' ? 'success' : status === 'REJECTED' ? 'error' : status === 'WITHDRAWN' ? 'neutral' : 'info';
  return (
    <ScBadge kind={kind} icon={null}>
      {APPLICATION_STATUS_LABEL[status]}
    </ScBadge>
  );
}
