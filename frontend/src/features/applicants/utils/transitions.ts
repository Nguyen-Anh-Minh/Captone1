import type { HrTargetStatus, InterviewMode, InterviewStatus } from '../types';

/** Button labels per target status. Which buttons show comes from `allowedTransitions` (Core status machine). */
export const ACTION_LABEL: Record<HrTargetStatus, string> = {
  UNDER_REVIEW: 'Xem xét hồ sơ',
  INTERVIEW: 'Mời phỏng vấn',
  ACCEPTED: 'Nhận ứng viên',
  REJECTED: 'Từ chối',
};

export const ACTION_TOAST: Record<HrTargetStatus, string> = {
  UNDER_REVIEW: 'Đã chuyển hồ sơ sang "Đang xem xét".',
  INTERVIEW: 'Đã gửi lời mời phỏng vấn tới ứng viên.',
  ACCEPTED: 'Đã nhận ứng viên.',
  REJECTED: 'Đã từ chối ứng viên.',
};

export const INTERVIEW_ACTIVE = (status: string) => status === 'SCHEDULED' || status === 'RESCHEDULED';

export const INTERVIEW_STATUS_LABEL: Record<InterviewStatus, string> = {
  SCHEDULED: 'Đã hẹn',
  RESCHEDULED: 'Đã đổi lịch',
  CANCELLED: 'Đã huỷ',
  DONE: 'Đã phỏng vấn',
};

export const INTERVIEW_MODE_LABEL: Record<InterviewMode, string> = { ONLINE: 'Online', ONSITE: 'Trực tiếp' };

/** Applicant detail page; `jobId` keeps the back link on the same job. */
export const applicantHref = (a: { id: string; jobId: string }) => `/employer/applicants/${a.id}?jobId=${a.jobId}`;
