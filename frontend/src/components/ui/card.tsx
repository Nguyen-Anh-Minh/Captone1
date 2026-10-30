import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}

export function Card({ className, children, header, footer, ...rest }: CardProps) {
  return (
    <div
      {...rest}
      className={cn(
        'rounded-card border border-border bg-surface text-main shadow-subtle transition-all duration-150',
        className,
      )}
    >
      {header && <div className="border-b border-border px-5 py-4">{header}</div>}
      <div className="p-5">{children}</div>
      {footer && <div className="border-t border-border bg-slate-50/70 px-5 py-3 rounded-b-card">{footer}</div>}
    </div>
  );
}
