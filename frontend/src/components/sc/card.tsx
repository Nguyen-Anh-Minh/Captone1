import type { HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Card theo UI Design Document v1.2, mục 2.1.20d:
 * nền trắng #FFFFFF, viền 1px #E0E0E0, radius 8px.
 * Dùng làm Job Card / Skill Card (roadmap) / Candidate Card.
 */
export interface ScCardProps extends HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export function ScCard({ hoverable = false, className, children, ...rest }: ScCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)]',
        hoverable && 'transition-all hover:border-sc-input-line/60 hover:shadow-[0_8px_24px_rgba(21,49,120,0.10)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
