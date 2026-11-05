import type { ApplicationFilter, ApplicationStatus, MyApplication } from '../types';

/** Mirrors STUDENT_WITHDRAWABLE in Core (applications/domain/status-machine). Core still decides. */
const WITHDRAWABLE: ApplicationStatus[] = ['SUBMITTED', 'UNDER_REVIEW'];

export function canWithdraw(status: ApplicationStatus): boolean {
  return WITHDRAWABLE.includes(status);
}

const FILTER_STATUSES: Record<Exclude<ApplicationFilter, 'ALL'>, ApplicationStatus[]> = {
  PROCESSING: ['SUBMITTED', 'UNDER_REVIEW'],
  INTERVIEW: ['INTERVIEW'],
  ACCEPTED: ['ACCEPTED'],
};

export function matchesFilter(app: MyApplication, filter: ApplicationFilter): boolean {
  return filter === 'ALL' || FILTER_STATUSES[filter].includes(app.status);
}

export function countByFilter(apps: MyApplication[]): Record<ApplicationFilter, number> {
  return {
    ALL: apps.length,
    PROCESSING: apps.filter((a) => matchesFilter(a, 'PROCESSING')).length,
    INTERVIEW: apps.filter((a) => matchesFilter(a, 'INTERVIEW')).length,
    ACCEPTED: apps.filter((a) => matchesFilter(a, 'ACCEPTED')).length,
  };
}

export const PROGRESS_STEPS = ['Đã nộp', 'Nhà tuyển dụng xem', 'Phỏng vấn', 'Kết quả'] as const;

/** Index of the last reached step of the progress bar (Figma frame 8, item 6). */
export function progressStep(status: ApplicationStatus): number {
  switch (status) {
    case 'SUBMITTED':
      return 0;
    case 'UNDER_REVIEW':
      return 1;
    case 'INTERVIEW':
      return 2;
    case 'ACCEPTED':
    case 'REJECTED':
      return 3;
    case 'WITHDRAWN':
      return -1;
  }
}

/** Latest note written by the employer (interview time, offer…), shown under the progress bar. */
export function latestNote(app: MyApplication): string | null {
  for (let i = app.history.length - 1; i >= 0; i -= 1) {
    const note = app.history[i].note?.trim();
    if (note) return note;
  }
  return null;
}
