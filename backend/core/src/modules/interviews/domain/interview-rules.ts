import { ACTIVE_INTERVIEW_STATUSES, InterviewStatus } from '../entities/interview.entity';

/** Interview rules (HR-09). No Nest or TypeORM imports. */

export const MIN_DURATION_MIN = 15;
export const MAX_DURATION_MIN = 480;

export const isInterviewActive = (status: InterviewStatus) => ACTIVE_INTERVIEW_STATUSES.includes(status);
export const canReschedule = (status: InterviewStatus) => isInterviewActive(status);
export const canCancel = (status: InterviewStatus) => isInterviewActive(status);
/** Marked DONE only once it has started. */
export const canComplete = (i: { status: InterviewStatus; scheduledAt: Date }, now = new Date()) =>
  isInterviewActive(i.status) && i.scheduledAt <= now;

/** A new or moved slot must be in the future. */
export const isFutureSlot = (scheduledAt: Date, now = new Date()) => scheduledAt.getTime() > now.getTime();
