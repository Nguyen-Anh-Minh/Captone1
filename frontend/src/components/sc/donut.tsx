import { cn } from '@/utils/cn';

/**
 * FE-1 — Donut chart theo UI Design Document v1.2, mục 2.1.20d.4:
 * track #E0E0E0, fill #153178, chữ giữa in đậm màu #153178.
 * Dùng cho "Độ phù hợp của bạn" (2.1.9) và readiness (2.1.12).
 */
export function ScDonut({
  value,
  size = 132,
  strokeWidth = 14,
  centerLabel,
  className,
}: {
  /** 0–100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Nhãn phụ dưới số %, VD "Trung bình" */
  centerLabel?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (clamped / 100) * circumference;

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E0E0E0" strokeWidth={strokeWidth} />
        {/* 0% draws nothing: a round line cap would otherwise paint a dot that reads as progress. */}
        {filled > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#153178"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference - filled}`}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-extrabold leading-none text-sc-primary" style={{ fontSize: size / 4.4 }}>
          {clamped}%
        </span>
        {centerLabel && (
          <span className="mt-1 text-xs font-medium text-sc-muted">{centerLabel}</span>
        )}
      </div>
    </div>
  );
}
