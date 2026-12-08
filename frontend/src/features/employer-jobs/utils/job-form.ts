import type { EmployerJob, JobInput, JobQualification, JobType, SkillRequirement } from '../types';

/** Form state: numbers are kept as strings while typing. */
export interface JobFormValues {
  title: string;
  jobType: JobType;
  field: string;
  location: string;
  isRemote: boolean;
  salaryMin: string;
  salaryMax: string;
  experienceMonths: string;
  description: string;
  requirements: string;
  benefits: string;
  skills: { skillId: number; name: string; requirement: SkillRequirement; minProficiency?: number | null }[];
  qualifications: JobQualification[];
  /** s43: last day to apply, YYYY-MM-DD in Vietnam time ('' = none on an older job). */
  deadline: string;
}

export type JobFormErrors = Partial<Record<keyof JobFormValues, string>>;

export const EMPTY_JOB_FORM: JobFormValues = {
  title: '',
  jobType: 'INTERNSHIP',
  field: '',
  location: '',
  isRemote: false,
  salaryMin: '',
  salaryMax: '',
  experienceMonths: '',
  description: '',
  requirements: '',
  benefits: '',
  skills: [],
  qualifications: [],
  deadline: '',
};

const VN_OFFSET_MS = 7 * 3_600_000;
/** Same limits as Core jobDeadline (jobs/domain/job-rules.ts). */
export const DEFAULT_JOB_DAYS = 30;
export const MAX_JOB_DAYS = 365;
/** Today in Vietnam as YYYY-MM-DD, plus `days`. */
export function vnDay(days = 0, now = Date.now()): string {
  const today = new Date(now + VN_OFFSET_MS).toISOString().slice(0, 10);
  return new Date(Date.parse(`${today}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
/** expiresAt (00:00 Vietnam of the day after the last day) -> the last day, YYYY-MM-DD. */
export function lastDayOf(expiresAt: string | null | undefined): string {
  if (!expiresAt) return '';
  const t = new Date(expiresAt).getTime();
  return Number.isNaN(t) ? '' : new Date(t - 1 + VN_OFFSET_MS).toISOString().slice(0, 10);
}
/** A new job starts with the default deadline (today + 30 days), which the HR can change. */
export function newJobForm(now = Date.now()): JobFormValues {
  return { ...EMPTY_JOB_FORM, deadline: vnDay(DEFAULT_JOB_DAYS, now) };
}

export function toFormValues(job: EmployerJob): JobFormValues {
  return {
    title: job.title,
    jobType: job.jobType,
    field: job.field,
    location: job.location,
    isRemote: job.isRemote,
    salaryMin: job.salaryMin?.toString() ?? '',
    salaryMax: job.salaryMax?.toString() ?? '',
    experienceMonths: job.experienceMonths?.toString() ?? '',
    description: job.description,
    requirements: job.requirements,
    benefits: job.benefits ?? '',
    skills: job.skills.map((s) => ({ skillId: s.skillId, name: s.skill.canonicalName, requirement: s.requirement, minProficiency: s.minProficiency })),
    qualifications: (job.qualifications ?? []).map((q) => ({ kind: q.kind, name: q.name, requirement: q.requirement })),
    deadline: lastDayOf(job.expiresAt),
  };
}

const toInt = (v: string) => (v.trim() === '' ? undefined : Number(v));
const isNonNegativeInt = (v: string) => v.trim() === '' || /^\d+$/.test(v.trim());

/** Client checks mirroring JobDto; Core validates again and its message is shown on failure. */
export function validateJob(v: JobFormValues, now = Date.now()): JobFormErrors {
  const errors: JobFormErrors = {};
  const day = (v.deadline ?? '').trim();
  if (day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) errors.deadline = 'Ngày không hợp lệ.';
    else if (day < vnDay(0, now)) errors.deadline = 'Hạn nộp phải từ hôm nay trở đi.';
    else if (day > vnDay(MAX_JOB_DAYS, now)) errors.deadline = `Hạn nộp tối đa ${MAX_JOB_DAYS} ngày kể từ hôm nay.`;
  }
  if (!v.title.trim()) errors.title = 'Vui lòng nhập vị trí tuyển dụng.';
  else if (v.title.trim().length > 200) errors.title = 'Tối đa 200 ký tự.';
  if (!v.field.trim()) errors.field = 'Vui lòng nhập ngành nghề.';
  if (!v.location.trim()) errors.location = 'Vui lòng nhập địa điểm làm việc.';
  if (!v.description.trim()) errors.description = 'Vui lòng mô tả công việc.';
  if (!v.requirements.trim()) errors.requirements = 'Vui lòng nhập yêu cầu ứng viên.';
  if (!isNonNegativeInt(v.salaryMin)) errors.salaryMin = 'Nhập số nguyên không âm (VNĐ).';
  if (!isNonNegativeInt(v.salaryMax)) errors.salaryMax = 'Nhập số nguyên không âm (VNĐ).';
  if (!errors.salaryMin && !errors.salaryMax) {
    const min = toInt(v.salaryMin);
    const max = toInt(v.salaryMax);
    if (min != null && max != null && min > max) errors.salaryMax = 'Mức "Đến" phải lớn hơn hoặc bằng mức "Từ".';
  }
  if (!isNonNegativeInt(v.experienceMonths)) errors.experienceMonths = 'Nhập số tháng (số nguyên).';
  const quals = v.qualifications.filter((q) => q.name.trim());
  if (quals.length > MAX_QUALIFICATIONS) errors.qualifications = `Tối đa ${MAX_QUALIFICATIONS} yêu cầu.`;
  else if (quals.filter((q) => q.kind === 'DEGREE').length > 1) errors.qualifications = 'Chỉ khai báo một bằng cấp tối thiểu.';
  else if (quals.some((q) => q.kind !== 'DEGREE' && (q.name.trim().length < 2 || q.name.trim().length > 200))) {
    errors.qualifications = 'Tên chuyên ngành, chứng chỉ, giấy phép phải từ 2 đến 200 ký tự.';
  }
  return errors;
}

const MAX_QUALIFICATIONS = 15;

/** The 7 steps of the job wizard (MASTER PROMPT HR §7.4) and the form fields each step owns. */
export const WIZARD_STEPS = [
  'Thông tin công việc', 'Mô tả và trách nhiệm', 'Yêu cầu chuyên môn', 'Kỹ năng bắt buộc và ưu tiên',
  'Bằng cấp, chứng chỉ, giấy phép', 'Lương và phúc lợi', 'Xem trước và gửi duyệt',
] as const;

const STEP_FIELDS: (keyof JobFormValues)[][] = [
  ['title', 'jobType', 'field', 'location', 'isRemote', 'deadline'], ['description'], ['requirements', 'experienceMonths'], ['skills'],
  ['qualifications'], ['salaryMin', 'salaryMax', 'benefits'], [],
];

/** Errors of one step only, so "Tiếp tục" blocks on what the HR can see. */
export function errorsForStep(step: number, errors: JobFormErrors): JobFormErrors {
  const out: JobFormErrors = {};
  for (const f of STEP_FIELDS[step] ?? []) if (errors[f]) out[f] = errors[f];
  return out;
}

/** First step (0-based) holding an error, or -1. */
export function firstStepWithError(errors: JobFormErrors): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((f) => errors[f]));
}

export function toJobInput(v: JobFormValues): JobInput {
  return {
    title: v.title.trim(),
    jobType: v.jobType,
    field: v.field.trim(),
    location: v.location.trim(),
    isRemote: v.isRemote,
    salaryMin: toInt(v.salaryMin),
    salaryMax: toInt(v.salaryMax),
    experienceMonths: toInt(v.experienceMonths),
    description: v.description.trim(),
    requirements: v.requirements.trim(),
    benefits: v.benefits.trim() || undefined,
    skills: v.skills.map((s) => ({ skillId: s.skillId, requirement: s.requirement, ...(s.minProficiency ? { minProficiency: s.minProficiency } : {}) })),
    qualifications: v.qualifications.map((q) => ({ kind: q.kind, name: q.name.trim(), requirement: q.requirement })).filter((q) => q.name),
    ...(v.deadline?.trim() ? { expiresAt: v.deadline.trim() } : {}),
  };
}
