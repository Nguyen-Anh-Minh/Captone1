import { Briefcase, MapPin } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Core match/domain/preference-fit.ts: what the student wants (profile) vs the job. Never part of the OKF score. */
export interface PreferenceFit {
  location: 'MATCH' | 'REMOTE' | 'OTHER' | 'UNKNOWN';
  field: 'MATCH' | 'OTHER' | 'UNKNOWN';
  wanted: { location: string | null; field: string | null };
}

const LOCATION: Record<PreferenceFit['location'], string> = {
  MATCH: 'Đúng nơi bạn muốn', REMOTE: 'Làm từ xa', OTHER: 'Khác nơi bạn muốn', UNKNOWN: 'Chưa chọn nơi làm việc',
};
const FIELD: Record<PreferenceFit['field'], string> = {
  MATCH: 'Đúng lĩnh vực bạn chọn', OTHER: 'Khác lĩnh vực bạn chọn', UNKNOWN: 'Chưa chọn lĩnh vực',
};
const tone = (v: string) => (v === 'MATCH' || v === 'REMOTE'
  ? 'bg-sc-success-bg text-sc-success-text'
  : v === 'OTHER' ? 'bg-sc-match-bg text-sc-match-text' : 'border border-sc-line text-sc-muted');

/**
 * "Hợp nguyện vọng": two small labels next to (never inside) the match score. `compact` drops the UNKNOWN labels,
 * for list cards.
 */
export function ScPreferenceFit({ fit, compact, className }: { fit: PreferenceFit | null | undefined; compact?: boolean; className?: string }) {
  if (!fit) return null;
  const loc = compact && fit.location === 'UNKNOWN' ? null : fit.location;
  const fld = compact && fit.field === 'UNKNOWN' ? null : fit.field;
  if (!loc && !fld) return null;
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {loc && (
        <span title={fit.wanted.location ? `Bạn muốn làm ở: ${fit.wanted.location}` : 'Chọn nơi làm việc mong muốn trong hồ sơ'}
          className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', tone(loc))}>
          <MapPin className="h-3 w-3" aria-hidden="true" />{LOCATION[loc]}
        </span>
      )}
      {fld && (
        <span title={fit.wanted.field ? `Lĩnh vực bạn chọn: ${fit.wanted.field}` : 'Chọn lĩnh vực trong hồ sơ'}
          className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', tone(fld))}>
          <Briefcase className="h-3 w-3" aria-hidden="true" />{FIELD[fld]}
        </span>
      )}
    </span>
  );
}
