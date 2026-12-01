'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface CandidateTab<K extends string> { key: K; label: ReactNode; count?: number | null }

/**
 * Candidate Portal tabs (Fluid motion, docs/UI_UX_DESIGN_SYSTEM.md §18): ONE white pill slides under the active tab
 * (transform + width, 300 ms ease-out) instead of each tab switching its own background. Keyboard: ←/→ move between
 * tabs (WAI-ARIA tabs pattern). Used on candidate pages only, so HR / Admin tabs are unchanged.
 */
export function CandidateTabs<K extends string>({
  tabs, value, onChange, label, className,
}: { tabs: CandidateTab<K>[]; value: K; onChange: (k: K) => void; label: string; className?: string }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const el = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!el) return setPill(null);
      setPill({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [value, tabs.length]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.key === value);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.key);
    requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  }

  return (
    <div className={cn('max-w-full overflow-x-auto', className)}>
      <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKey}
        className="relative inline-flex min-w-max items-center gap-1 rounded-xl bg-slate-100 p-1">
        <span aria-hidden="true"
          className={cn('absolute bottom-1 left-0 top-1 rounded-lg bg-white shadow-subtle transition-[transform,width,opacity] duration-smooth ease-sc-out',
            pill ? 'opacity-100' : 'opacity-0')}
          style={{ width: pill?.w ?? 0, transform: `translateX(${pill?.x ?? 0}px)` }} />
        {tabs.map((t) => {
          const on = t.key === value;
          return (
            <button key={t.key} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onChange(t.key)}
              className={cn('relative z-10 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-[14px] transition-colors duration-fast ease-sc-std active:scale-[0.98]',
                on ? 'font-semibold text-sc-primary' : 'font-medium text-slate-600 hover:text-sc-primary')}>
              {t.label}
              {t.count != null && (
                <span className={cn('rounded-full px-1.5 text-[12px] font-semibold', on ? 'bg-sc-info-bg text-sc-primary' : 'bg-slate-200 text-slate-600')}>{t.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
