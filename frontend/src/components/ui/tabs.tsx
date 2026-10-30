'use client';

import { useId, type KeyboardEvent } from 'react';
import { cn } from '@/utils/cn';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  badge?: number | string;
}

interface TabsProps<K extends string> {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  label: string;
  className?: string;
}

/** Controlled tab list; keyboard accessible with Arrow keys. */
export function Tabs<K extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: TabsProps<K>) {
  const id = useId();

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = items.findIndex((t) => t.key === value);
    const next = items[(i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length];
    onChange(next.key);
    document.getElementById(`${id}-${next.key}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('flex gap-2 border-b border-border', className)}
    >
      {items.map((tab) => {
        const selected = tab.key === value;
        return (
          <button
            key={tab.key}
            id={`${id}-${tab.key}`}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors select-none cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              selected
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-muted hover:border-slate-300 hover:text-main',
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                  selected
                    ? 'bg-primary-light text-primary'
                    : 'bg-slate-100 text-slate-600',
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
