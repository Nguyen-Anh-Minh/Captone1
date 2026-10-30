import type { ReactNode } from 'react';
import { AlertCircle, FileQuestion, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

/** The three data states every screen must handle (DESIGN_SYSTEM §6). */

export function LoadingSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      className={cn('space-y-3', className)}
      aria-busy="true"
      aria-label="Đang tải dữ liệu"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-card border border-border bg-slate-100"
        />
      ))}
    </div>
  );
}

export function SkeletonItem({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-control bg-slate-200', className)}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-card border border-dashed border-border bg-surface p-8 text-center transition-colors shadow-subtle',
        className,
      )}
    >
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-muted">
        {icon || <FileQuestion className="h-5 w-5" strokeWidth={1.5} />}
      </div>
      <h3 className="text-sm font-semibold text-main">{title}</h3>
      {description && <p className="mt-1 text-xs text-muted max-w-sm mx-auto leading-relaxed">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Không thể tải dữ liệu',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-card border border-match-low-border bg-match-low-bg p-6 text-center text-main',
        className,
      )}
    >
      <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-match-low">
        <AlertCircle className="h-5 w-5" strokeWidth={1.5} />
      </div>
      <h3 className="text-sm font-semibold text-match-low">{title}</h3>
      <p className="mt-1 text-xs text-muted max-w-sm mx-auto">{message}</p>
      {onRetry && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
          >
            Thử tải lại
          </Button>
        </div>
      )}
    </div>
  );
}
