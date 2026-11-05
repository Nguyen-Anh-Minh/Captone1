'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Chip theo UI Design Document v1.2, mục 2.1.20c:
 * - unselected: nền trắng, chữ + viền 0.5px #908C8C, radius 16px
 * - selected  : nền trắng, chữ + viền 0.5px #153178, radius 16px
 */
export interface ScChipProps {
  label: ReactNode;
  selected?: boolean;
  onSelect?: () => void;
  showCheck?: boolean;
  className?: string;
}

export function ScChip({ label, selected = false, onSelect, showCheck = false, className }: ScChipProps) {
  const interactive = typeof onSelect === 'function';

  const content = (
    <>
      {showCheck && selected && <Check className="h-3 w-3" strokeWidth={2.5} />}
      {label}
    </>
  );

  const classes = cn(
    'inline-flex items-center gap-1 rounded-[16px] border-[0.5px] bg-white px-3.5 py-1.5 text-xs font-medium transition-colors',
    selected
      ? 'border-sc-primary text-sc-primary'
      : 'border-sc-chip-text text-sc-chip-text',
    interactive && 'cursor-pointer hover:border-sc-primary hover:text-sc-primary select-none',
    className,
  );

  if (!interactive) {
    return <span className={classes}>{content}</span>;
  }

  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={classes}>
      {content}
    </button>
  );
}
