import { cn } from '@/utils/cn';

/**
 * FE-1 — Progress bar theo UI Design Document v1.2, mục 2.1.20d.3:
 * track #E0E0E0, fill #153178, radius 8px.
 */
export function ScProgress({
  value,
  className,
  barClassName,
  height = 8,
}: {
  /** 0–100 */
  value: number;
  className?: string;
  barClassName?: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('w-full overflow-hidden rounded-full bg-sc-line', className)}
      style={{ height }}
    >
      <div
        className={cn('h-full rounded-full bg-sc-bar transition-[width] duration-500', barClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/** Progress có nhãn "Mức hoàn thiện hồ sơ: 88%" (mục 2.1.10.3). */
export function ScLabeledProgress({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-[14px] font-medium text-sc-ink">{label}</span>
        <span className="text-[14px] font-bold text-sc-title">{value}%</span>
      </div>
      <ScProgress value={value} />
    </div>
  );
}
