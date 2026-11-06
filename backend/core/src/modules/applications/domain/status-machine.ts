import { ApplicationStatus } from '../entities/application.entity';

/** Allowed application status transitions (Design §2.7.5, BUSINESS_RULES §5). Single source of truth. */
export const HR_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['INTERVIEW', 'ACCEPTED', 'REJECTED'],
  INTERVIEW: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};
export const STUDENT_WITHDRAWABLE: ApplicationStatus[] = ['SUBMITTED', 'UNDER_REVIEW'];
export const FINAL_APPLICATION_STATUSES: ApplicationStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN'];

export const canHrMove = (from: ApplicationStatus, to: ApplicationStatus) => HR_TRANSITIONS[from].includes(to);
export const canWithdraw = (status: ApplicationStatus) => STUDENT_WITHDRAWABLE.includes(status);
export const isFinalApplicationStatus = (status: ApplicationStatus) => FINAL_APPLICATION_STATUSES.includes(status);
/** What the HR UI may offer next (API field `allowedTransitions`, so the FE never re-defines the machine). */
export const allowedHrTransitions = (from: ApplicationStatus): ApplicationStatus[] => [...HR_TRANSITIONS[from]];
/** Interviews can only be scheduled while the application is in the INTERVIEW stage. */
export const canScheduleInterview = (status: ApplicationStatus) => status === 'INTERVIEW';
/** Reaching a final status cancels the upcoming interviews of the application. */
export const cancelsInterviews = (to: ApplicationStatus) => isFinalApplicationStatus(to);
