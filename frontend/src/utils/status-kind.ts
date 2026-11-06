import type { ScBadgeKind } from '@/components/sc/badge';

type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

/**
 * Colour of an application status in the FE-1 badge style (UI Design Document v1.2, 2.1.20c).
 * The label still comes from the single status map: statusLabel('application', status).
 */
export function applicationBadgeKind(status: ApplicationStatus): ScBadgeKind {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'REJECTED') return 'error';
  if (status === 'INTERVIEW') return 'match';
  return 'neutral';
}
