import type { JobSummary, JobType } from '../types';

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  INTERNSHIP: 'Thực tập',
  FRESHER: 'Fresher',
  PART_TIME: 'Bán thời gian',
  JUNIOR: 'Junior',
  MIDDLE: 'Middle',
  SENIOR: 'Senior',
};

const VND = new Intl.NumberFormat('vi-VN');

export function formatSalary(job: Pick<JobSummary, 'salaryMin' | 'salaryMax'>): string {
  const { salaryMin: min, salaryMax: max } = job;
  if (min == null && max == null) return 'Thoả thuận';
  if (min != null && max != null) return min === max ? `${VND.format(min)} VNĐ` : `${VND.format(min)} – ${VND.format(max)} VNĐ`;
  return min != null ? `Từ ${VND.format(min)} VNĐ` : `Đến ${VND.format(max!)} VNĐ`;
}

/** "8 – 12 triệu" (cards); falls back to the full VNĐ text when a value is below one million (no rounding to 0). */
export function formatSalaryShort(job: Pick<JobSummary, 'salaryMin' | 'salaryMax'>): string {
  const { salaryMin: min, salaryMax: max } = job;
  if (min == null && max == null) return 'Thoả thuận';
  if ((min != null && min < 1_000_000) || (max != null && max < 1_000_000)) return formatSalary(job);
  const m = (v: number) => (v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
  if (min != null && max != null) return min === max ? `${m(min)} triệu` : `${m(min)} – ${m(max)} triệu`;
  return min != null ? `Từ ${m(min)} triệu` : `Đến ${m(max!)} triệu`;
}

/** "Hôm nay", "3 ngày trước", "2 tuần trước", then the date. */
export function postedAgo(iso: string | null): string | null {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Hôm nay';
  if (days < 7) return `${days} ngày trước`;
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

/** Dataset locations come lower-case ("hà nội, hồ chí minh"): capitalise each word for display only. */
export function displayLocation(location: string | null | undefined): string {
  return (location ?? '').trim().replace(/(^|[\s,(/-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase('vi-VN'));
}

const VN_DAY = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * s43: application deadline of a job. expiresAt is 00:00 (Vietnam) of the day AFTER the last day to apply, so the
 * last day is the Vietnam date of expiresAt - 1 ms. `daysLeft` counts whole days left including today (1 = closes tonight).
 * null when the job has no deadline.
 */
export function jobDeadline(expiresAt: string | null | undefined, now = Date.now()): { lastDay: string; daysLeft: number; label: string } | null {
  if (!expiresAt) return null;
  const end = new Date(expiresAt).getTime();
  if (Number.isNaN(end)) return null;
  const lastDay = VN_DAY.format(new Date(end - 1));
  const daysLeft = Math.max(0, Math.ceil((end - now) / 86_400_000));
  const label = daysLeft <= 0 ? 'Đã hết hạn' : daysLeft === 1 ? 'Hạn nộp hôm nay' : daysLeft <= 3 ? `Còn ${daysLeft} ngày` : `Hạn nộp ${lastDay.slice(0, 5)}`;
  return { lastDay, daysLeft, label };
}

const PY_LIST = /\[\s*(['"])([\s\S]*?)\1\s*\]/g;
/**
 * Dataset text sometimes holds a Python list literal ("['Bảo hiểm', 'Thưởng lễ tết']"). A text that is only a list
 * becomes one item per line; a list inside a sentence ("Bằng cấp: ['Đại học']") becomes "Bằng cấp: Đại học".
 */
export function unlistText(text: string | null | undefined): string {
  if (!text) return '';
  return text.split(/\r?\n/).map((line) => line.replace(PY_LIST, (whole: string, _q: string, body: string) => {
    const items = body.split(/['"]\s*,\s*['"]/).map((x) => x.trim()).filter(Boolean);
    return line.trim() === whole.trim() ? items.join('\n') : items.join(', ');
  })).join('\n');
}

/** Display name of a dataset code ("vietjobs-2025" -> "VietJobs 2025"). */
export function datasetName(code: string | null | undefined): string {
  if (!code) return 'không rõ';
  const known: Record<string, string> = { 'vietjobs-2025': 'VietJobs 2025' };
  return known[code] ?? code;
}
