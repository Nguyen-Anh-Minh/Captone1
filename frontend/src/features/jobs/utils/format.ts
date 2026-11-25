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
