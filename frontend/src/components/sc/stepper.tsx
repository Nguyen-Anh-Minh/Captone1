import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Stepper/Timeline theo UI Design Document v1.2, mục 2.1.20d.5:
 * dot hoàn thành #153178, dot pending #E0E0E0, có đường nối.
 * Mặc định 4 bước: "Đã nộp" → "Xem" → "Phỏng vấn" → "Kết quả" (2.1.13.7).
 */
export const APPLICATION_STEPS = ['Đã nộp', 'Xem', 'Phỏng vấn', 'Kết quả'] as const;

export function ScStepper({
  steps = APPLICATION_STEPS,
  /** Số bước đã hoàn thành (1-based). VD currentStep=2 → bước 1 xong, bước 2 đang làm. */
  currentStep,
  className,
}: {
  steps?: readonly string[];
  currentStep: number;
  className?: string;
}) {
  return (
    <ol className={cn('flex items-center', className)} aria-label='Tiến trình đơn ứng tuyển'>
      {steps.map((label, i) => {
        const stepNo = i + 1;
        const done = stepNo < currentStep;
        const active = stepNo === currentStep;
        return (
          <li key={label} className={cn('flex items-center', i < steps.length - 1 && 'flex-1')}>
            <div className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
                  done && 'bg-sc-primary text-white',
                  active && 'border-2 border-sc-primary bg-white text-sc-primary',
                  !done && !active && 'border-2 border-sc-line bg-white text-sc-muted',
                )}
              >
                {done ? <Check className="h-3 w-3" strokeWidth={3} /> : stepNo}
              </span>
              <span
                className={cn(
                  'whitespace-nowrap text-[10px] font-medium',
                  done || active ? 'text-sc-primary' : 'text-sc-muted',
                )}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <span className={cn('mx-1.5 mb-4 h-[2px] flex-1 rounded', done ? 'bg-sc-primary' : 'bg-sc-line')} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
