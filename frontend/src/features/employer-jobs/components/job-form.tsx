'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Info, Plus, X } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { cn } from '@/utils/cn';
import { useSaveJob, useSkillCatalog } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, MAX_JOB_SKILLS, type JobType, type SkillRequirement } from '../types';
import {
  EMPTY_JOB_FORM,
  toJobInput,
  validateJob,
  type JobFormErrors,
  type JobFormValues,
} from '../utils/job-form';

interface Props {
  /** Present when editing an existing job. */
  jobId?: string;
  initial?: JobFormValues;
}

/** "Đăng tin tuyển dụng" form (Figma frame 10), fields follow Core JobDto. */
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
        toast(jobId ? 'Đã lưu thay đổi tin tuyển dụng.' : 'Đã gửi tin tuyển dụng, đang chờ Admin duyệt.', 'success');
        router.push('/employer');
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-[1fr_320px] gap-6">
      <div className="space-y-6 rounded-card border border-border bg-surface p-6 shadow-subtle">
        <div>
          <h2 className="text-xl font-bold text-navy-800">Nhu cầu tuyển dụng</h2>
          <p className="mt-1 text-sm text-muted">
            Điền thông tin vị trí bạn đang cần tuyển. Tin mới sẽ được Admin kiểm duyệt trước khi hiển thị cho ứng viên.
          </p>
        </div>

        <Field label="Vị trí tuyển dụng" id="title" required error={errors.title}>
          <Input
            id="title"
            value={values.title}
            maxLength={200}
            placeholder="VD: Thực tập sinh Frontend React"
            onChange={(e) => set('title', e.target.value)}
            aria-invalid={!!errors.title}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Cấp bậc / hình thức" id="jobType" required>
            <Select id="jobType" value={values.jobType} onChange={(e) => set('jobType', e.target.value as JobType)}>
              {(Object.keys(JOB_TYPE_LABEL) as JobType[]).map((t) => (
                <option key={t} value={t}>
                  {JOB_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ngành nghề" id="field" required error={errors.field}>
            <Input
              id="field"
              value={values.field}
              placeholder="VD: Công nghệ thông tin"
              onChange={(e) => set('field', e.target.value)}
              aria-invalid={!!errors.field}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Địa điểm làm việc" id="location" required error={errors.location}>
            <Input
              id="location"
              value={values.location}
              placeholder="VD: Đà Nẵng"
              onChange={(e) => set('location', e.target.value)}
              aria-invalid={!!errors.location}
            />
          </Field>
          <Field label="Kinh nghiệm tối thiểu (tháng)" id="experienceMonths" error={errors.experienceMonths}>
            <Input
              id="experienceMonths"
              inputMode="numeric"
              value={values.experienceMonths}
              placeholder="0"
              onChange={(e) => set('experienceMonths', e.target.value)}
            />
          </Field>
        </div>
        <Checkbox
          id="isRemote"
          label="Cho phép làm từ xa (remote)"
          checked={values.isRemote}
          onChange={(e) => set('isRemote', e.target.checked)}
        />

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-main">Mức lương / ngân sách cho vị trí (VNĐ / tháng)</legend>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="salaryMin" className="sr-only">
                Từ
              </label>
              <Input
                id="salaryMin"
                inputMode="numeric"
                placeholder="Từ"
                value={values.salaryMin}
                onChange={(e) => set('salaryMin', e.target.value)}
              />
              {errors.salaryMin && <p className="mt-1 text-xs font-medium text-danger">{errors.salaryMin}</p>}
            </div>
            <div>
              <label htmlFor="salaryMax" className="sr-only">
                Đến
              </label>
              <Input
                id="salaryMax"
                inputMode="numeric"
                placeholder="Đến"
                value={values.salaryMax}
                onChange={(e) => set('salaryMax', e.target.value)}
              />
              {errors.salaryMax && <p className="mt-1 text-xs font-medium text-danger">{errors.salaryMax}</p>}
            </div>
          </div>
          <p className="text-xs text-muted">Để trống cả hai nếu lương thoả thuận.</p>
        </fieldset>

        <Field label="Mô tả công việc" id="description" required error={errors.description}>
          <Textarea
            id="description"
            rows={5}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            aria-invalid={!!errors.description}
          />
        </Field>
        <Field label="Yêu cầu ứng viên" id="requirements" required error={errors.requirements}>
          <Textarea
            id="requirements"
            rows={4}
            value={values.requirements}
            onChange={(e) => set('requirements', e.target.value)}
            aria-invalid={!!errors.requirements}
          />
        </Field>
        <Field label="Quyền lợi" id="benefits">
          <Textarea id="benefits" rows={3} value={values.benefits} onChange={(e) => set('benefits', e.target.value)} />
        </Field>

        <SkillPicker value={values.skills} onChange={(skills) => set('skills', skills)} />

        <div className="flex justify-end gap-3 border-t border-border pt-5">
          <Button type="button" variant="secondary" onClick={() => router.push('/employer')} disabled={save.isPending}>
            Huỷ
          </Button>
          <Button type="submit" loading={save.isPending} className="min-w-[140px]">
            {jobId ? 'Lưu thay đổi' : 'Lưu và gửi duyệt'}
          </Button>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-card bg-gradient-to-b from-navy-800 to-navy-600 p-6 text-white shadow-card">
          <h3 className="text-base font-semibold">Mẹo viết tin hiệu quả</h3>
          <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-slate-200">
            <li>Tên vị trí ngắn gọn, đúng chuyên môn.</li>
            <li>Chọn đủ kỹ năng bắt buộc để AI tính % phù hợp chính xác hơn.</li>
            <li>Ghi rõ mức lương giúp tăng số lượng ứng viên.</li>
          </ul>
        </div>
        <div className="flex items-start gap-2 rounded-card border border-border bg-surface p-4 text-xs text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <p>
            Ngày tuyển dụng, số lượng cần tuyển và nguồn ngân sách (có trong Figma) chưa có trong API đăng tin — đã ghi
            nhận để BE-2 bổ sung.
          </p>
        </div>
      </aside>
    </form>
  );
}

function SkillPicker({
  value,
  onChange,
}: {
  value: JobFormValues['skills'];
  onChange: (skills: JobFormValues['skills']) => void;
}) {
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
      <legend className="text-sm font-medium text-main">
        Kỹ năng yêu cầu <span className="font-normal text-muted">({value.length}/{MAX_JOB_SKILLS})</span>
      </legend>
      <div className="flex gap-2">
        <label htmlFor="skill-select" className="sr-only">
          Chọn kỹ năng
        </label>
        <Select
          id="skill-select"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          disabled={catalog.isPending || value.length >= MAX_JOB_SKILLS}
          className="flex-1"
        >
          <option value="">{catalog.isPending ? 'Đang tải danh mục kỹ năng…' : 'Chọn kỹ năng'}</option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.canonicalName}
              {s.category ? ` · ${s.category}` : ''}
            </option>
          ))}
        </Select>
        <label htmlFor="skill-requirement" className="sr-only">
          Mức yêu cầu
        </label>
        <Select
          id="skill-requirement"
          value={requirement}
          onChange={(e) => setRequirement(e.target.value as SkillRequirement)}
          className="w-36"
        >
          <option value="REQUIRED">Bắt buộc</option>
          <option value="PREFERRED">Ưu tiên</option>
        </Select>
        <Button type="button" variant="outline" onClick={add} disabled={!selected} leftIcon={<Plus className="h-4 w-4" />}>
          Thêm
        </Button>
      </div>
      {catalog.isError && <p className="text-xs text-danger">Không tải được danh mục kỹ năng: {catalog.error.message}</p>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1">
          {value.map((s) => (
            <li
              key={s.skillId}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium',
                s.requirement === 'REQUIRED'
                  ? 'border-navy-800/30 bg-primary-light text-navy-800'
                  : 'border-border bg-slate-50 text-slate-600',
              )}
            >
              {s.name}
              <span className="text-[10px] uppercase opacity-70">{s.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}</span>
              <button
                type="button"
                aria-label={`Bỏ kỹ năng ${s.name}`}
                onClick={() => onChange(value.filter((x) => x.skillId !== s.skillId))}
                className="rounded-full p-0.5 hover:bg-white cursor-pointer"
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
