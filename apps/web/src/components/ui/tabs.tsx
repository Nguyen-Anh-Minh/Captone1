'use client';

import { useId, type KeyboardEvent } from 'react';
import { cn } from '@/utils/cn';

export interface TabItem<K extends string> {
  key: K;
  label: string;
}

interface TabsProps<K extends string> {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  label: string;
}

/** Controlled tab list (the panel is rendered by the caller); arrow keys move between tabs. */
export function Tabs<K extends string>({ items, value, onChange, label }: TabsProps<K>) {
  const id = useId();

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = items.findIndex((t) => t.key === value);
    const next = items[(i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length];
    onChange(next.key);
    document.getElementById(`${id}-${next.key}`)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 border-b border-slate-200">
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
              '-mb-px border-b-2 px-4 py-2 text-sm',
              selected ? 'border-primary-600 font-medium text-primary-700' : 'border-transparent text-slate-600 hover:text-slate-900',
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
