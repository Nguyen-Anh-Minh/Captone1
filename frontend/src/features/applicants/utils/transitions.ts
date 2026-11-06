import type { ApplicationStatus, HrTargetStatus } from '../types';

/** Mirrors HR_TRANSITIONS in Core (applications/domain/status-machine) to show only valid buttons. Core enforces it. */
const HR_TRANSITIONS: Record<ApplicationStatus, HrTargetStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['INTERVIEW', 'ACCEPTED', 'REJECTED'],
  INTERVIEW: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export function canMove(from: ApplicationStatus, to: HrTargetStatus): boolean {
  return HR_TRANSITIONS[from].includes(to);
}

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

export type InterviewMode = 'ONLINE' | 'ONSITE';

/**
 * Interview scheduling has no endpoint yet (FEATURE_MAP: interviews TBD). Until then the invitation
 * is sent as the note of the INTERVIEW status change, which the student sees on "Đơn ứng tuyển".
 */
export function interviewNote(input: { date: string; time: string; mode: InterviewMode; place: string; extra: string }): string {
  const [y, m, d] = input.date.split('-');
  const lines = [
    `Lịch phỏng vấn: ${d}/${m}/${y} lúc ${input.time} · ${input.mode === 'ONLINE' ? 'Online' : 'Trực tiếp'}`,
    input.place.trim() && `${input.mode === 'ONLINE' ? 'Link' : 'Địa điểm'}: ${input.place.trim()}`,
    input.extra.trim(),
  ];
  return lines.filter(Boolean).join('\n');
}
