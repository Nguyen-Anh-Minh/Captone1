import { Badge, type Tone } from '@/components/ui/badge';

/**
 * THE single status -> (label, tone) map (DESIGN_SYSTEM §4). Values mirror the Core status
 * unions (BUSINESS_RULES); add a value here when Core adds it, never a second map elsewhere.
 * Match scores are a different scale and are not shown with this component.
 */
const STATUS = {
  application: {
    SUBMITTED: ['Đã nộp', 'info'],
    UNDER_REVIEW: ['Đang xem xét', 'warning'],
    INTERVIEW: ['Phỏng vấn', 'primary'],
    ACCEPTED: ['Trúng tuyển', 'success'],
    REJECTED: ['Không phù hợp', 'danger'],
    WITHDRAWN: ['Đã rút', 'neutral'],
  },
  job: {
    DRAFT: ['Nháp', 'neutral'],
    PENDING: ['Chờ duyệt', 'warning'],
    PUBLISHED: ['Đang tuyển', 'success'],
    REJECTED: ['Bị từ chối', 'danger'],
    CLOSED: ['Đã đóng', 'neutral'],
  },
  cv: {
    UPLOADED: ['Đã tải lên', 'neutral'],
    PARSING: ['Đang phân tích', 'info'],
    PARSED: ['Đã phân tích', 'success'],
    FAILED: ['Phân tích lỗi', 'danger'],
  },
  user: {
    PENDING: ['Chờ duyệt', 'warning'],
    ACTIVE: ['Hoạt động', 'success'],
    LOCKED: ['Đã khoá', 'danger'],
  },
  company: {
    PENDING: ['Chờ xác minh', 'warning'],
    VERIFIED: ['Đã xác minh', 'success'],
    REJECTED: ['Bị từ chối', 'danger'],
  },
} as const satisfies Record<string, Record<string, readonly [string, Tone]>>;

type StatusMap = typeof STATUS;
export type StatusKind = keyof StatusMap;
export type StatusOf<K extends StatusKind> = keyof StatusMap[K] & string;

export function statusLabel<K extends StatusKind>(kind: K, status: StatusOf<K>): string {
  return (STATUS[kind][status] as readonly [string, Tone])[0];
}

export function StatusBadge<K extends StatusKind>({ kind, status }: { kind: K; status: StatusOf<K> }) {
  const [label, tone] = STATUS[kind][status] as readonly [string, Tone];
  return <Badge tone={tone}>{label}</Badge>;
}
