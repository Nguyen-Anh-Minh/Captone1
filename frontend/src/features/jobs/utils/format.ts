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
  if (min != null && max != null) return `${VND.format(min)} – ${VND.format(max)} VNĐ`;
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
