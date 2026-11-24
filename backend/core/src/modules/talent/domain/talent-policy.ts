import { createHash } from 'crypto';
import type { InvitationStatus } from '../entities/talent-invitation.entity';

/**
 * Anonymous reference of a student inside one job's talent list. Stable for that job, different across jobs,
 * so two employers (or two jobs) cannot join their lists to track one student.
 */
export function talentRef(studentId: string, jobId: string): string {
  return createHash('sha256').update(`${studentId}:${jobId}`).digest('hex').slice(0, 12);
}

/** Short label shown instead of a name, e.g. "Ứng viên #A3F9". */
export function talentAlias(ref: string): string {
  return `Ứng viên #${ref.slice(0, 4).toUpperCase()}`;
}

/** Identity is revealed only after the student chose to engage with this job. */
export function canRevealIdentity(invitation: InvitationStatus | null, applied: boolean): boolean {
  return applied || invitation === 'ACCEPTED';
}

export function canRespond(status: InvitationStatus): boolean {
  return status === 'PENDING';
}
