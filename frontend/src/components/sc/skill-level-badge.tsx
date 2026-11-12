import type { SkillLevel } from '@/types/skill-level';
import { skillLevelLabel } from '@/utils/skill-level';
import { ScBadge } from './badge';

/** One badge per level state; "Chưa đánh giá" is never drawn as 0/5. */
export function SkillLevelBadge({ level, className }: { level: SkillLevel; className?: string }) {
  const label = skillLevelLabel(level);
  return (
    <span title={label.hint} className={className}>
      <ScBadge kind={label.tone} icon={label.tone === 'success' ? undefined : null}>
        {label.text}
      </ScBadge>
    </span>
  );
}
