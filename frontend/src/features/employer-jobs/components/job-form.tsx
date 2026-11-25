'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Info, Plus, X } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { FIGMA } from '@/config/figma-assets';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { cn } from '@/utils/cn';
import { useAnalyzeJob, useSaveJob, useSkillCatalog, type JdAnalysis } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, MAX_JOB_SKILLS, type JobType, type SkillRequirement } from '../types';
import { EMPTY_JOB_FORM, toJobInput, validateJob, type JobFormErrors, type JobFormValues } from '../utils/job-form';
import { SectorOptions } from '@/components/sc/sector-options';
import { SECTOR_LIST_ID } from '@/config/sectors';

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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <ScCard className="p-5 sm:p-6">
        <form onSubmit={onSubmit} noValidate>
          <h2 className="text-[18px] font-bold text-sc-primary">Nhu cầu tuyển dụng</h2>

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
              <ScInput id="field" list={SECTOR_LIST_ID} value={values.field} placeholder="Chọn nhóm ngành, VD: Y tế - Dược" onChange={(e) => set('field', e.target.value)} />
              <SectorOptions />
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
            <JdAssist values={values} onApply={(skills) => set('skills', skills)} />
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
        <ScCard className="overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- static illustration exported from the Figma file */}
          <img src={FIGMA.illustration} alt="" className="h-[360px] w-full object-cover" />
          <div className="space-y-2 p-5">
          <h3 className="text-[15px] font-bold text-sc-ink">Tuyển đúng người, nhanh hơn</h3>
          <p className="text-xs leading-relaxed text-sc-muted">
            Chọn đủ kỹ năng bắt buộc để hệ thống chấm độ phù hợp và xếp hạng ứng viên chính xác hơn. Tin mới được Admin
            duyệt trước khi hiển thị.
          </p>
          </div>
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

/** "Phân tích bằng AI": suggests skills with a minimum level from the job text; HR reviews before saving. */
function JdAssist({ values, onApply }: { values: JobFormValues; onApply: (skills: JobFormValues['skills']) => void }) {
  const toast = useToast();
  const analyze = useAnalyzeJob();
  const [result, setResult] = useState<JdAnalysis | null>(null);
  const ready = values.title.trim() && values.description.trim().length >= 30;

  function run() {
    analyze.mutate(
      { title: values.title, description: values.description, requirements: values.requirements },
      { onSuccess: setResult, onError: (e) => toast(e.message, 'danger') },
    );
  }

  function apply() {
    if (!result) return;
    const have = new Set(values.skills.map((s) => s.skillId));
    const added = result.skills.filter((s) => !have.has(s.skillId)).map((s) => ({
      skillId: s.skillId, name: s.name, requirement: s.requirement, minProficiency: s.minLevel,
    }));
    onApply([...values.skills, ...added].slice(0, MAX_JOB_SKILLS));
    setResult(null);
  }

  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-sc-muted">AI đọc tiêu đề và mô tả, gợi ý kỹ năng và level tối thiểu. Bạn xem lại trước khi lưu.</p>
        <ScButton type="button" variant="outline" onClick={run} disabled={!ready || analyze.isPending}>
          {analyze.isPending ? 'Đang phân tích…' : 'Phân tích bằng AI'}
        </ScButton>
      </div>
      {result && (
        <div className="mt-3 space-y-2 text-sm">
          {result.warnings.map((w) => <p key={w} className="text-amber-700">⚠ {w}</p>)}
          <ul className="space-y-1">
            {result.skills.map((s) => (
              <li key={s.skillId}>
                <span className="font-semibold">{s.name}</span> · {s.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}
                {s.minLevel ? ` · level ≥ ${s.minLevel}` : ''} <span className="text-sc-muted">— {s.reason}</span>
              </li>
            ))}
          </ul>
          {result.unmatched.length > 0 && <p className="text-sc-muted">Chưa có trong danh mục: {result.unmatched.join(', ')}</p>}
          <ScButton type="button" onClick={apply} disabled={result.skills.length === 0}>Thêm các kỹ năng gợi ý</ScButton>
        </div>
      )}
    </div>
  );
}
