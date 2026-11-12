import { cn } from '@/utils/cn';

/**
 * Application timeline as in Figma "8. Đơn ứng tuyển": small dots on a thin line, labels under the dots.
 * Done and current steps are navy; a rejected application paints its last step red.
 */
export const APPLICATION_STEPS = ['Đã nộp', 'Nhà tuyển dụng xem', 'Phỏng vấn', 'Kết quả'] as const;

export function ScStepper({
  steps = APPLICATION_STEPS,
  /** Steps reached (1-based). currentStep=2 → steps 1 and 2 are reached. */
  currentStep,
  failed = false,
  className,
}: {
  steps?: readonly string[];
  currentStep: number;
  /** Paint the final step red and label it "Từ chối". */
  failed?: boolean;
  className?: string;
}) {
  return (
    <ol className={cn('grid', className)} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Tiến trình đơn ứng tuyển">
      {steps.map((label, i) => {
        const reached = i + 1 <= currentStep;
        const red = failed && reached && i === steps.length - 1;
        return (
          <li key={label} className="relative flex flex-col items-center" aria-current={i + 1 === Math.min(currentStep, steps.length) ? 'step' : undefined}>
            {i > 0 && (
              <span
                className={cn('absolute right-1/2 top-[4px] h-px w-full', reached ? (red ? 'bg-sc-danger-text' : 'bg-sc-primary') : 'bg-sc-line')}
                aria-hidden="true"
              />
            )}
            <span className={cn('relative z-10 h-[9px] w-[9px] rounded-full', red ? 'bg-sc-danger-text' : reached ? 'bg-sc-primary' : 'bg-sc-line')} />
            <span className={cn('mt-1.5 text-center text-[11px] font-medium leading-tight', red ? 'text-sc-danger-text' : reached ? 'text-sc-primary' : 'text-sc-chip-text')}>
              {red && label === 'Kết quả' ? 'Từ chối' : label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
