import { cn } from '@/utils/cn';

interface MatchBadgeProps {
  score: number; // 0 - 100
  className?: string;
}

export function MatchBadge({ score, className }: MatchBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold select-none border',
        'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
        className,
      )}
    >
      {score}% Match
    </span>
  );
}
