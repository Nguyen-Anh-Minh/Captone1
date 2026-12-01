import type { SkillLevel } from '@/types/skill-level';
import { ScBadge } from './badge';

/**
 * Whether a skill's knowledge was checked by an assessment. No level number on screen (MASTER PROMPT ADDENDUM §9, §13).
 */
export function SkillLevelBadge({ level, className }: { level: SkillLevel; className?: string }) {
  const checked = level.status === 'ASSESSED';
  return (
    <span className={className}>
      <ScBadge kind={checked ? 'success' : 'neutral'} icon={checked ? undefined : null}>{checked ? 'Đã kiểm tra kiến thức' : 'Chưa kiểm tra'}</ScBadge>
    </span>
  );
}
