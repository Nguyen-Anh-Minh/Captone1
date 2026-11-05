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
        'rounded-[8px] border border-sc-line bg-white',
        hoverable && 'transition-shadow hover:shadow-[0_4px_16px_rgba(21,49,120,0.10)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
