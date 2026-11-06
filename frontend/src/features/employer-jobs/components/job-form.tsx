'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Info, Plus, X } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { cn } from '@/utils/cn';
import { useSaveJob, useSkillCatalog } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, MAX_JOB_SKILLS, type JobType, type SkillRequirement } from '../types';
import { EMPTY_JOB_FORM, toJobInput, validateJob, type JobFormErrors, type JobFormValues } from '../utils/job-form';

interface Props {
  /** Present when editing an existing job. */
  jobId?: string;
  initial?: JobFormValues;
}

/**
 * "Nhu cầu tuyển dụng" (UI Design Document v1.2, 2.1.15) sending Core's JobDto.
 * Creating keeps the employer on the page (the new job appears in "Tin đã đăng"); editing returns to /employer.
 */
export function JobForm({ jobId, initial = EMPTY_JOB_FORM }: Props) {
  const router = useRouter();
  const toast = useToast();
  const save = useSaveJob(jobId);
  const [values, setValues] = useState<JobFormValues>(initial);
  const [errors, setErrors] = useState<JobFormErrors>({});

  function set<K extends keyof JobFormValues>(key: K, value: JobFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateJob(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(toJobInput(values), {
      onSuccess: () => {
        if (jobId) {
          toast('Đã lưu thay đổi tin tuyển dụng.', 'success');
          router.push('/employer');
        } else {
          toast('Đã gửi tin tuyển dụng, đang chờ Admin duyệt.', 'success');
          setValues(EMPTY_JOB_FORM);
        }
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
      <ScCard className="p-5 sm:p-6">
        <form onSubmit={onSubmit} noValidate>
          <h2 className="text-base font-bold text-sc-ink">Nhu cầu tuyển dụng</h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labeled label="Vị trí chuyên môn" id="title" error={errors.title}>
              <ScInput
                id="title"
                value={values.title}
                maxLength={200}
                placeholder="VD: Thực tập sinh IT Support"
                onChange={(e) => set('title', e.target.value)}
                aria-invalid={!!errors.title}
              />
            </Labeled>
            <Labeled label="Cấp bậc" id="jobType">
              <ScSelect id="jobType" value={values.jobType} onChange={(e) => set('jobType', e.target.value as JobType)}>
                {(Object.keys(JOB_TYPE_LABEL) as JobType[]).map((t) => (
                  <option key={t} value={t}>
                    {JOB_TYPE_LABEL[t]}
                  </option>
                ))}
              </ScSelect>
            </Labeled>
            <Labeled label="Ngành nghề" id="field" error={errors.field}>
              <ScInput id="field" value={values.field} placeholder="VD: Công nghệ thông tin" onChange={(e) => set('field', e.target.value)} />
            </Labeled>
            <Labeled label="Địa điểm làm việc" id="location" error={errors.location}>
              <ScInput id="location" value={values.location} placeholder="VD: Đà Nẵng" onChange={(e) => set('location', e.target.value)} />
            </Labeled>
            <Labeled label="Ngân sách từ (VNĐ/tháng)" id="salaryMin" error={errors.salaryMin}>
              <ScInput id="salaryMin" inputMode="numeric" placeholder="Từ" value={values.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} />
            </Labeled>
            <Labeled label="Đến (VNĐ/tháng)" id="salaryMax" error={errors.salaryMax}>
              <ScInput id="salaryMax" inputMode="numeric" placeholder="Đến" value={values.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} />
            </Labeled>
            <Labeled label="Kinh nghiệm tối thiểu (tháng)" id="experienceMonths" error={errors.experienceMonths}>
              <ScInput id="experienceMonths" inputMode="numeric" placeholder="0" value={values.experienceMonths} onChange={(e) => set('experienceMonths', e.target.value)} />
            </Labeled>
            <label className="inline-flex cursor-pointer items-center gap-2 self-end pb-2.5 text-sm text-sc-ink">
              <input
                type="checkbox"
                checked={values.isRemote}
                onChange={(e) => set('isRemote', e.target.checked)}
                className="h-4 w-4 accent-sc-primary"
              />
              Cho phép làm từ xa (remote)
            </label>
          </div>
          <p className="mt-1.5 text-xs text-sc-muted">Để trống cả hai ô ngân sách nếu lương thoả thuận.</p>

          <div className="mt-4 space-y-4">
            <Labeled label="Mô tả công việc" id="description" error={errors.description}>
              <ScTextarea id="description" rows={5} value={values.description} onChange={(e) => set('description', e.target.value)} />
            </Labeled>
            <Labeled label="Yêu cầu ứng viên" id="requirements" error={errors.requirements}>
              <ScTextarea id="requirements" rows={4} value={values.requirements} onChange={(e) => set('requirements', e.target.value)} />
            </Labeled>
            <Labeled label="Quyền lợi" id="benefits">
              <ScTextarea id="benefits" rows={3} value={values.benefits} onChange={(e) => set('benefits', e.target.value)} />
            </Labeled>
            <SkillPicker value={values.skills} onChange={(skills) => set('skills', skills)} />
          </div>

          <div className="mt-6 flex gap-2.5">
            <ScButton type="submit" disabled={save.isPending}>
              {save.isPending ? 'Đang lưu…' : jobId ? 'Lưu thay đổi' : 'Lưu'}
            </ScButton>
            {jobId && (
              <ScButton type="button" variant="outline" href="/employer">
                Huỷ
              </ScButton>
            )}
          </div>
        </form>
      </ScCard>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <ScCard className="flex flex-col items-center gap-4 p-6 text-center">
          <svg viewBox="0 0 200 120" className="w-full max-w-[220px]" aria-hidden="true">
            <rect x="0" y="96" width="200" height="24" fill="#153178" opacity="0.9" />
            <rect x="18" y="52" width="26" height="44" fill="#D0E7FF" />
            <rect x="52" y="36" width="30" height="60" fill="#FFFFFF" stroke="#E0E0E0" />
            <rect x="90" y="58" width="24" height="38" fill="#D0E7FF" />
            <rect x="122" y="28" width="34" height="68" fill="#FFFFFF" stroke="#E0E0E0" />
            <rect x="164" y="62" width="22" height="34" fill="#D0E7FF" />
            <circle cx="100" cy="70" r="7" fill="#F2C9A9" />
            <path d="M88 96 C88 82 94 78 100 78 C106 78 112 82 112 96 Z" fill="#153178" />
          </svg>
          <h3 className="text-sm font-bold text-sc-ink">Tuyển đúng người, nhanh hơn</h3>
          <p className="text-xs leading-relaxed text-sc-muted">
            Chọn đủ kỹ năng bắt buộc để hệ thống chấm độ phù hợp và xếp hạng ứng viên chính xác hơn. Tin mới được Admin
            duyệt trước khi hiển thị.
          </p>
        </ScCard>
        <div className="flex items-start gap-2 rounded-[8px] bg-sc-surface/40 p-3 text-xs leading-relaxed text-sc-ink">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" strokeWidth={1.8} />
          Thời gian tuyển dụng, số lượng cần tuyển và nguồn ngân sách (trong Figma) chưa có trong API đăng tin — chờ BE-2 bổ sung.
        </div>
      </aside>
    </div>
  );
}

function Labeled({ label, id, error, children }: { label: string; id: string; error?: string; children: ReactNode }) {
  return (
    <ScField label={label} htmlFor={id}>
      {children}
      {error && (
        <p role="alert" className="text-xs font-medium text-sc-danger-text">
          {error}
        </p>
      )}
    </ScField>
  );
}

function SkillPicker({ value, onChange }: { value: JobFormValues['skills']; onChange: (skills: JobFormValues['skills']) => void }) {
  const catalog = useSkillCatalog();
  const [selected, setSelected] = useState('');
  const [requirement, setRequirement] = useState<SkillRequirement>('REQUIRED');

  const chosen = new Set(value.map((s) => s.skillId));
  const options = (catalog.data ?? []).filter((s) => !chosen.has(s.id));

  function add() {
    const skill = catalog.data?.find((s) => s.id === Number(selected));
    if (!skill) return;
    onChange([...value, { skillId: skill.id, name: skill.canonicalName, requirement }]);
    setSelected('');
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold text-sc-ink">
        Kỹ năng yêu cầu <span className="font-normal text-sc-muted">({value.length}/{MAX_JOB_SKILLS})</span>
      </legend>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="skill-select" className="sr-only">
          Chọn kỹ năng
        </label>
        <ScSelect
          id="skill-select"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          disabled={catalog.isPending || value.length >= MAX_JOB_SKILLS}
          className="flex-1"
        >
          <option value="">{catalog.isPending ? 'Đang tải danh mục kỹ năng…' : '— Chọn kỹ năng —'}</option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.canonicalName}
              {s.category ? ` · ${s.category}` : ''}
            </option>
          ))}
        </ScSelect>
        <label htmlFor="skill-requirement" className="sr-only">
          Mức yêu cầu
        </label>
        <ScSelect
          id="skill-requirement"
          value={requirement}
          onChange={(e) => setRequirement(e.target.value as SkillRequirement)}
          className="sm:w-36"
        >
          <option value="REQUIRED">Bắt buộc</option>
          <option value="PREFERRED">Ưu tiên</option>
        </ScSelect>
        <ScButton type="button" variant="outline" onClick={add} disabled={!selected} leftIcon={<Plus className="h-4 w-4" />}>
          Thêm
        </ScButton>
      </div>
      {catalog.isError && <p className="text-xs text-sc-danger-text">Không tải được danh mục kỹ năng: {catalog.error.message}</p>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1">
          {value.map((s) => (
            <li
              key={s.skillId}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[16px] border-[0.5px] bg-white px-3 py-1 text-xs font-medium',
                s.requirement === 'REQUIRED' ? 'border-sc-primary text-sc-primary' : 'border-sc-chip-text text-sc-chip-text',
              )}
            >
              {s.name}
              <span className="text-[10px] uppercase opacity-70">{s.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}</span>
              <button
                type="button"
                aria-label={`Bỏ kỹ năng ${s.name}`}
                onClick={() => onChange(value.filter((x) => x.skillId !== s.skillId))}
                className="cursor-pointer rounded-full p-0.5 hover:bg-sc-surface/50"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
