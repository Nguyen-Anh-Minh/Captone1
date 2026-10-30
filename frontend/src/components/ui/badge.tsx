import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type Tone =
  | 'neutral'
  | 'primary'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'match-high'
  | 'match-mid'
  | 'match-low';

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
  primary: 'bg-blue-50 text-blue-700 border border-blue-200',
  info: 'bg-sky-50 text-sky-700 border border-sky-200',
  success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border border-rose-200',
  'match-high': 'bg-match-high-bg text-match-high border border-match-high-border',
  'match-mid': 'bg-match-mid-bg text-match-mid border border-match-mid-border',
  'match-low': 'bg-match-low-bg text-match-low border border-match-low-border',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-normal select-none border',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
