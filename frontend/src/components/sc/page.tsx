import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { toneOf } from '@/utils/tone';
import { ScCard } from './card';

/** Page body used by every inner page: 1200 px column on the light page background (Figma inner pages). */
export function ScPage({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-[1200px] animate-fade-up px-4 pb-24 pt-8 sm:px-6', className)}>{children}</div>;
}

/** Page title block: 26 px navy title, short description, optional actions on the right. */
export function ScPageTitle({ title, description, actions, className }: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold text-sc-primary">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[14px] leading-relaxed text-sc-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/** White rounded panel with an 18 px navy heading, as the cards of the Figma inner pages. */
export function ScPanel({ title, description, actions, className, bodyClassName, children }: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <ScCard className={cn('p-6', className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[18px] font-bold text-sc-primary">{title}</h2>}
            {description && <p className="mt-1 text-[13px] leading-relaxed text-sc-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </ScCard>
  );
}

/** Small stat tile ("Tổng đơn đã nộp 5"), as on the Figma applications page. */
export function ScStat({ label, value, className }: { label: ReactNode; value: ReactNode; className?: string }) {
  return (
    <ScCard hoverable className={cn('relative overflow-hidden px-5 py-4 text-center', className)}>
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', typeof label === 'string' ? toneOf(label).split(' ')[0] : 'bg-sc-surface')} />
      <p className="text-[14px] text-sc-ink">{label}</p>
      <p className="mt-1 text-[26px] font-bold text-sc-primary">{value}</p>
    </ScCard>
  );
}
