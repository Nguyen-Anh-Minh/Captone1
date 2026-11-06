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
  REJECTED: ['REJECTED'],
};

export function matchesFilter(app: MyApplication, filter: ApplicationFilter): boolean {
  return filter === 'ALL' || FILTER_STATUSES[filter].includes(app.status);
}

export function countByFilter(apps: MyApplication[]): Record<ApplicationFilter, number> {
  const count = (f: ApplicationFilter) => apps.filter((a) => matchesFilter(a, f)).length;
  return { ALL: apps.length, PROCESSING: count('PROCESSING'), INTERVIEW: count('INTERVIEW'), ACCEPTED: count('ACCEPTED'), REJECTED: count('REJECTED') };
}

/**
 * Active step of ScStepper "Đã nộp → Xem → Phỏng vấn → Kết quả" (1-based; earlier steps are done).
 * Null when the application was withdrawn: no progress is shown.
 */
export function stepperStep(status: ApplicationStatus): number | null {
  switch (status) {
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
      return 2;
    case 'INTERVIEW':
      return 3;
    case 'ACCEPTED':
    case 'REJECTED':
      return 5;
    case 'WITHDRAWN':
      return null;
  }
}

/** Latest note written by the employer (interview time, offer…), shown under the job. */
export function latestNote(app: MyApplication): string | null {
  for (let i = app.history.length - 1; i >= 0; i -= 1) {
    const note = app.history[i].note?.trim();
    if (note) return note;
  }
  return null;
}

/** Up to 3 letters for the company tile, e.g. "FPT Software" -> "FS". */
export function companyInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}
