import { ApplicationStatus } from '../entities/application.entity';

/** Allowed application status transitions (Design §2.7.5). */
export const HR_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['INTERVIEW', 'ACCEPTED', 'REJECTED'],
  INTERVIEW: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};
export const STUDENT_WITHDRAWABLE: ApplicationStatus[] = ['SUBMITTED', 'UNDER_REVIEW'];

export const canHrMove = (from: ApplicationStatus, to: ApplicationStatus) => HR_TRANSITIONS[from].includes(to);
