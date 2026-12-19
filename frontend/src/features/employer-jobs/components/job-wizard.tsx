'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Eye, Plus, Save, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { SectorOptions } from '@/components/sc/sector-options';
import { SECTOR_LIST_ID } from '@/config/sectors';
import { cn } from '@/utils/cn';
import { formatSalaryRange } from '@/utils/format';
import {
  useAnalyzeJob, useDeleteJobDraft, useJobDraft, useSaveJob, useSaveJobDraft, useSkillCatalog, type JdAnalysis,
} from '../api/employer-jobs-api';
import {
  DEGREE_LABEL, DEGREE_LEVELS, JOB_TYPE_LABEL, MAX_JOB_QUALIFICATIONS, MAX_JOB_SKILLS, QUALIFICATION_KIND_LABEL,
  type JobQualification, type JobType, type QualificationKind, type SkillRequirement,
} from '../types';
import {
  EMPTY_JOB_FORM, errorsForStep, firstStepWithError, MAX_JOB_DAYS, newJobForm, toJobInput, validateJob, vnDay, WIZARD_STEPS,
  type JobFormErrors, type JobFormValues,
} from '../utils/job-form';
import { groupThousands, onlyDigits } from '@/utils/format';

/** Old browser-only draft (before TC-JB-17): still offered once, then moved to the server. */
const DRAFT_KEY = 'sc.employer.jobDraft';

interface Props {
  /** Editing an existing job (PUT); otherwise a new job (POST, waits for Admin moderation). */
  jobId?: string;
  initial?: JobFormValues;
  /** Title shown above the steps. */
  heading: string;
}

/**
 * Job wizard (MASTER PROMPT HR §7.4): 7 steps instead of one long form, with job qualifications (migration 0030).
 * Skill levels are not shown (MASTER PROMPT ADDENDUM §9); a level already stored on an older job is kept as is. A new job's
 * draft is kept on the server (one per HR account, TC-JB-17), so it can be continued from another browser; it is not a job
 * until it is submitted (same JobDto as before).
 */
export function JobWizard({ jobId, initial = EMPTY_JOB_FORM, heading }: Props) {
  const router = useRouter();
  const toast = useToast();
  const save = useSaveJob(jobId);
  const [values, setValues] = useState<JobFormValues>(() => (initial === EMPTY_JOB_FORM ? newJobForm() : initial));
  const [errors, setErrors] = useState<JobFormErrors>({});
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const isNew = !jobId && initial === EMPTY_JOB_FORM;
  const serverDraft = useJobDraft(isNew);
  const saveServerDraft = useSaveJobDraft();
  const deleteServerDraft = useDeleteJobDraft();
  const [draftFound, setDraftFound] = useState<{ values: JobFormValues; step: number; savedAt: string | null; local: boolean } | null>(null);
  const [draftDismissed, setDraftDismissed] = useState(false);

  // Offer the saved draft of a NEW job (never over an edit or a duplicated job): the server copy first, else an old
  // browser-only draft.
  useEffect(() => {
    if (!isNew || draftDismissed || !serverDraft.isFetched) return;
    if (serverDraft.data) {
      setDraftFound({ values: { ...newJobForm(), ...(serverDraft.data.values as Partial<JobFormValues>) },
        step: serverDraft.data.step ?? 0, savedAt: serverDraft.data.updatedAt, local: false });
      return;
    }
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setDraftFound({ values: { ...newJobForm(), ...JSON.parse(raw) }, step: 0, savedAt: null, local: true });
    } catch { /* storage unavailable or corrupt draft */ }
  }, [isNew, draftDismissed, serverDraft.isFetched, serverDraft.data]);

  function resumeDraft() {
    if (!draftFound) return;
    setValues(draftFound.values);
    const target = Math.min(draftFound.step, WIZARD_STEPS.length - 1);
    setStep(target);
    setReached(target);
    setDraftFound(null);
    setDraftDismissed(true);
  }

  function discardDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    if (draftFound && !draftFound.local) deleteServerDraft.mutate();
    setDraftFound(null);
    setDraftDismissed(true);
  }

  function set<K extends keyof JobFormValues>(key: K, value: JobFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function saveDraft() {
    saveServerDraft.mutate({ values: values as unknown as Record<string, unknown>, step }, {
      onSuccess: () => {
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        setDraftDismissed(true);
        toast('Đã lưu bản nháp. Bạn có thể mở tiếp trên máy hoặc trình duyệt khác.', 'success');
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  function goTo(target: number) {
    if (target > step) {
      const own = errorsForStep(step, validateJob(values));
      if (Object.keys(own).length) { setErrors((e) => ({ ...e, ...own })); return; }
    }
    setStep(target);
    setReached((r) => Math.max(r, target));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function submit() {
    const found = validateJob(values);
    setErrors(found);
    const bad = firstStepWithError(found);
    if (bad >= 0) { setStep(bad); toast('Còn thông tin chưa hợp lệ ở bước ' + (bad + 1) + '.', 'danger'); return; }
    const input = toJobInput(values);
    // Editing: an unchanged deadline is not re-sent, so fixing a typo in an expired job is not blocked by its old date.
    if (jobId && values.deadline === initial.deadline) delete input.expiresAt;
    save.mutate(input, {
      onSuccess: () => {
        if (!jobId) {
          try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
          if (isNew) deleteServerDraft.mutate();
        }
        toast(jobId ? 'Đã lưu thay đổi tin tuyển dụng.' : 'Đã gửi tin tuyển dụng, đang chờ Admin duyệt.', 'success');
        router.push('/employer/jobs');
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  const last = WIZARD_STEPS.length - 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold text-sc-primary">{heading}</h1>
          <p className="mt-1 text-[14px] text-sc-muted">Bước {step + 1}/{WIZARD_STEPS.length}: {WIZARD_STEPS[step]}</p>
        </div>
        {!jobId && (
          <ScButton variant="outline" onClick={saveDraft} disabled={saveServerDraft.isPending} leftIcon={<Save className="h-4 w-4" />}>
            {saveServerDraft.isPending ? 'Đang lưu…' : 'Lưu bản nháp'}
          </ScButton>
        )}
      </div>

      {draftFound && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sc-input-line/40 bg-sc-info-bg px-4 py-3 text-[14px] text-sc-primary">
          <span>
            Có bản nháp &quot;{draftFound.values.title || 'chưa đặt tên'}&quot;
            {draftFound.local
              ? ' đã lưu trên trình duyệt này.'
              : ` lưu lúc ${draftFound.savedAt ? new Date(draftFound.savedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''} (bước ${draftFound.step + 1}).`}
          </span>
          <span className="flex gap-2">
            <ScButton className="h-8 px-3 text-[13px]" onClick={resumeDraft}>Tiếp tục bản nháp</ScButton>
            <ScButton variant="outline" className="h-8 px-3 text-[13px]" onClick={discardDraft}>Bỏ nháp</ScButton>
          </span>
        </div>
      )}

      <Steps step={step} reached={reached} onGo={goTo} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <ScCard className="p-5 sm:p-7">
          <div key={step} className="animate-fade-up">
            {step === 0 && <StepInfo values={values} errors={errors} set={set} />}
            {step === 1 && (
              <Section title="Mô tả và trách nhiệm" hint="Mỗi ý một dòng; dòng bắt đầu bằng dấu - sẽ hiển thị thành gạch đầu dòng.">
                <Labeled label="Mô tả công việc" id="description" error={errors.description}>
                  <ScTextarea id="description" rows={10} value={values.description} onChange={(e) => set('description', e.target.value)}
                    placeholder={'Giới thiệu ngắn về vị trí\n- Trách nhiệm 1\n- Trách nhiệm 2'} />
                </Labeled>
              </Section>
            )}
            {step === 2 && (
              <Section title="Yêu cầu chuyên môn" hint="Kinh nghiệm và yêu cầu chung. Kỹ năng cụ thể khai báo ở bước sau để hệ thống chấm độ phù hợp.">
                <div className="space-y-4">
                  <Labeled label="Yêu cầu ứng viên" id="requirements" error={errors.requirements}>
                    <ScTextarea id="requirements" rows={8} value={values.requirements} onChange={(e) => set('requirements', e.target.value)} />
                  </Labeled>
                  <Labeled label="Kinh nghiệm tối thiểu (tháng)" id="experienceMonths" error={errors.experienceMonths}>
                    <ScInput id="experienceMonths" inputMode="numeric" placeholder="0 = không yêu cầu" value={values.experienceMonths}
                      onChange={(e) => set('experienceMonths', e.target.value)} className="sm:max-w-[220px]" />
                  </Labeled>
                </div>
              </Section>
            )}
            {step === 3 && (
              <Section title="Kỹ năng bắt buộc và ưu tiên" hint="Chọn kỹ năng từ danh mục và đánh dấu bắt buộc hoặc ưu tiên. Kỹ năng bắt buộc được tính nặng hơn; AI chỉ gợi ý, không tự loại ứng viên.">
                <div className="space-y-4">
                  <JdAssist values={values} onApply={(skills) => set('skills', skills)} />
                  <SkillEditor value={values.skills} onChange={(skills) => set('skills', skills)} />
                </div>
              </Section>
            )}
            {step === 4 && (
              <Section title="Bằng cấp, chứng chỉ và giấy phép" hint="Chỉ yêu cầu liên quan tới công việc. Hệ thống không cho phép yêu cầu tuổi, giới tính, ngoại hình hay thông tin cá nhân khác.">
                <QualificationEditor value={values.qualifications} onChange={(q) => set('qualifications', q)} error={errors.qualifications} />
              </Section>
            )}
            {step === 5 && (
              <Section title="Lương và phúc lợi" hint="Để trống cả hai ô nếu lương thoả thuận.">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Labeled label="Lương từ (VNĐ/tháng)" id="salaryMin" error={errors.salaryMin}>
                    <ScInput id="salaryMin" inputMode="numeric" placeholder="VD: 8.000.000" value={groupThousands(values.salaryMin)} onChange={(e) => set('salaryMin', onlyDigits(e.target.value))} />
                  </Labeled>
                  <Labeled label="Đến (VNĐ/tháng)" id="salaryMax" error={errors.salaryMax}>
                    <ScInput id="salaryMax" inputMode="numeric" placeholder="VD: 12.000.000" value={groupThousands(values.salaryMax)} onChange={(e) => set('salaryMax', onlyDigits(e.target.value))} />
                  </Labeled>
                </div>
                <div className="mt-4">
                  <Labeled label="Quyền lợi" id="benefits">
                    <ScTextarea id="benefits" rows={6} value={values.benefits} onChange={(e) => set('benefits', e.target.value)}
                      placeholder={'- Lương tháng 13\n- Bảo hiểm đầy đủ'} />
                  </Labeled>
                </div>
              </Section>
            )}
            {step === 6 && <Preview values={values} errors={validateJob(values)} onEdit={setStep} />}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-sc-line pt-5">
            <ScButton variant="outline" onClick={() => (step === 0 ? router.push('/employer/jobs') : goTo(step - 1))}
              leftIcon={<ChevronLeft className="h-4 w-4" />}>
              {step === 0 ? 'Huỷ' : 'Quay lại'}
            </ScButton>
            {step < last ? (
              <ScButton onClick={() => goTo(step + 1)} rightIcon={<ChevronRight className="h-4 w-4" />}>
                {step === last - 1 ? 'Xem trước' : 'Tiếp tục'}
              </ScButton>
            ) : (
              <ScButton onClick={submit} disabled={save.isPending} leftIcon={<Send className="h-4 w-4" />}>
                {save.isPending ? 'Đang gửi…' : jobId ? 'Lưu thay đổi' : 'Gửi duyệt'}
              </ScButton>
            )}
          </div>
        </ScCard>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <ScCard className="p-5">
            <p className="text-[13px] font-bold uppercase tracking-wide text-sc-muted">Tóm tắt</p>
            <p className="mt-2 text-[16px] font-bold text-sc-ink">{values.title || 'Chưa đặt tên vị trí'}</p>
            <p className="text-[13px] text-sc-muted">{[JOB_TYPE_LABEL[values.jobType], values.field, values.location].filter(Boolean).join(' · ')}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-center">
              <Stat label="Kỹ năng bắt buộc" value={values.skills.filter((s) => s.requirement === 'REQUIRED').length} />
              <Stat label="Kỹ năng ưu tiên" value={values.skills.filter((s) => s.requirement === 'PREFERRED').length} />
              <Stat label="Bằng cấp/chứng chỉ" value={values.qualifications.length} />
              <Stat label="Kinh nghiệm (tháng)" value={values.experienceMonths || '0'} />
              <Stat label="Hạn nộp" value={values.deadline ? values.deadline.split('-').reverse().join('/') : '—'} />
            </dl>
          </ScCard>
          <div className="rounded-2xl border border-dashed border-sc-input-line/50 bg-white p-4 text-[12px] leading-relaxed text-sc-muted">
            Tin mới cần Admin duyệt trước khi hiển thị. Sửa tin đang tuyển sẽ cập nhật lại điểm phù hợp của ứng viên.
          </div>
        </aside>
      </div>
    </div>
  );
}

function Steps({ step, reached, onGo }: { step: number; reached: number; onGo: (i: number) => void }) {
  return (
    <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Các bước tạo tin">
      {WIZARD_STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        const reachable = i <= reached;
        return (
          <li key={label} className="min-w-[132px] flex-1">
            <button
              type="button" disabled={!reachable} onClick={() => onGo(i)} aria-current={current ? 'step' : undefined}
              className={cn('flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors',
                current ? 'border-sc-primary bg-sc-primary text-white shadow-[0_6px_18px_rgba(21,49,120,0.25)]'
                  : done ? 'border-sc-input-line/40 bg-white text-sc-primary hover:bg-sc-surface/40'
                    : 'border-sc-line bg-white text-sc-muted disabled:cursor-not-allowed')}
            >
              <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                current ? 'bg-white text-sc-primary' : done ? 'bg-sc-primary text-white' : 'bg-sc-page text-sc-muted')}>
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className="truncate text-[12px] font-semibold leading-tight">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepInfo({ values, errors, set }: {
  values: JobFormValues; errors: JobFormErrors; set: <K extends keyof JobFormValues>(k: K, v: JobFormValues[K]) => void;
}) {
  return (
    <Section title="Thông tin công việc" hint="Thông tin hiển thị đầu tiên trên thẻ việc làm.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Labeled label="Vị trí tuyển dụng" id="title" error={errors.title}>
          <ScInput id="title" value={values.title} maxLength={200} placeholder="VD: Thực tập sinh Kế toán" onChange={(e) => set('title', e.target.value)} />
        </Labeled>
        <Labeled label="Cấp bậc" id="jobType">
          <ScSelect id="jobType" value={values.jobType} onChange={(e) => set('jobType', e.target.value as JobType)}>
            {(Object.keys(JOB_TYPE_LABEL) as JobType[]).map((t) => <option key={t} value={t}>{JOB_TYPE_LABEL[t]}</option>)}
          </ScSelect>
        </Labeled>
        <Labeled label="Ngành nghề" id="field" error={errors.field}>
          <ScInput id="field" list={SECTOR_LIST_ID} value={values.field} placeholder="Chọn nhóm ngành, VD: Y tế - Dược" onChange={(e) => set('field', e.target.value)} />
          <SectorOptions />
        </Labeled>
        <Labeled label="Địa điểm làm việc" id="location" error={errors.location}>
          <ScInput id="location" value={values.location} placeholder="VD: Đà Nẵng" onChange={(e) => set('location', e.target.value)} />
        </Labeled>
        <Labeled label="Hạn nộp hồ sơ" id="deadline" error={errors.deadline}>
          <ScInput id="deadline" type="date" value={values.deadline} min={vnDay(0)} max={vnDay(MAX_JOB_DAYS)}
            onChange={(e) => set('deadline', e.target.value)} />
          <p className="mt-1 text-[12px] text-sc-muted">Ứng viên nộp được đến hết ngày này; sau đó tin tự ẩn khỏi danh sách và gợi ý.</p>
        </Labeled>
      </div>
      <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-sc-ink">
        <input type="checkbox" checked={values.isRemote} onChange={(e) => set('isRemote', e.target.checked)} className="h-4 w-4 accent-sc-primary" />
        Cho phép làm từ xa (remote)
      </label>
    </Section>
  );
}

function SkillEditor({ value, onChange }: { value: JobFormValues['skills']; onChange: (v: JobFormValues['skills']) => void }) {
  const catalog = useSkillCatalog();
  const [query, setQuery] = useState('');
  const chosen = new Set(value.map((s) => s.skillId));
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return (catalog.data ?? []).filter((s) => !chosen.has(s.id) && s.canonicalName.toLowerCase().includes(q)).slice(0, 8);
  }, [catalog.data, query, chosen]);

  function add(id: number, name: string) {
    if (value.length >= MAX_JOB_SKILLS) return;
    onChange([...value, { skillId: id, name, requirement: 'REQUIRED', minProficiency: null }]);
    setQuery('');
  }
  const update = (id: number, patch: Partial<JobFormValues['skills'][number]>) =>
    onChange(value.map((s) => (s.skillId === id ? { ...s, ...patch } : s)));

  return (
    <div className="space-y-3">
      <div className="relative">
        <ScInput aria-label="Tìm kỹ năng" value={query} onChange={(e) => setQuery(e.target.value)} disabled={catalog.isPending || value.length >= MAX_JOB_SKILLS}
          placeholder={catalog.isPending ? 'Đang tải danh mục kỹ năng…' : `Gõ để tìm kỹ năng (${value.length}/${MAX_JOB_SKILLS})`} />
        {matches.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-sc-line bg-white p-1 shadow-xl">
            {matches.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => add(s.id, s.canonicalName)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[14px] hover:bg-sc-page">
                  <span>{s.canonicalName}</span>
                  {s.category && <span className="text-[12px] text-sc-muted">{s.category}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {catalog.isError && <p className="text-xs text-sc-danger-text">Không tải được danh mục kỹ năng: {catalog.error.message}</p>}
      {value.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sc-line p-4 text-center text-[13px] text-sc-muted">
          Chưa có kỹ năng. Tin không có kỹ năng sẽ không được xếp hạng ứng viên.
        </p>
      ) : (
        <ul className="divide-y divide-sc-line rounded-xl border border-sc-line">
          {value.map((s) => (
            <li key={s.skillId} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <span className="min-w-[140px] flex-1 text-[14px] font-semibold text-sc-ink">{s.name}</span>
              <div role="group" aria-label={`Mức yêu cầu ${s.name}`} className="flex rounded-lg border border-sc-line p-0.5">
                {(['REQUIRED', 'PREFERRED'] as SkillRequirement[]).map((r) => (
                  <button key={r} type="button" aria-pressed={s.requirement === r} onClick={() => update(s.skillId, { requirement: r })}
                    className={cn('h-7 rounded-md px-2.5 text-[12px] font-semibold', s.requirement === r ? 'bg-sc-primary text-white' : 'text-sc-muted hover:text-sc-primary')}>
                    {r === 'REQUIRED' ? 'Bắt buộc' : 'Ưu tiên'}
                  </button>
                ))}
              </div>
              <button type="button" aria-label={`Bỏ ${s.name}`} onClick={() => onChange(value.filter((x) => x.skillId !== s.skillId))}
                className="rounded-lg p-1.5 text-sc-muted hover:bg-rose-50 hover:text-sc-danger-text">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QualificationEditor({ value, onChange, error }: { value: JobQualification[]; onChange: (v: JobQualification[]) => void; error?: string }) {
  const hasDegree = value.some((q) => q.kind === 'DEGREE');
  const add = (kind: QualificationKind) => {
    if (value.length >= MAX_JOB_QUALIFICATIONS) return;
    onChange([...value, { kind, name: kind === 'DEGREE' ? 'BACHELOR' : '', requirement: 'REQUIRED' }]);
  };
  const update = (i: number, patch: Partial<JobQualification>) => onChange(value.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(QUALIFICATION_KIND_LABEL) as QualificationKind[]).map((k) => (
          <ScButton key={k} variant="outline" className="h-9 px-3 text-[13px]" leftIcon={<Plus className="h-4 w-4" />}
            disabled={(k === 'DEGREE' && hasDegree) || value.length >= MAX_JOB_QUALIFICATIONS} onClick={() => add(k)}>
            {QUALIFICATION_KIND_LABEL[k]}
          </ScButton>
        ))}
      </div>
      {value.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sc-line p-4 text-center text-[13px] text-sc-muted">
          Không bắt buộc. Thêm nếu vị trí cần bằng cấp, chuyên ngành, chứng chỉ hoặc giấy phép hành nghề (VD: chứng chỉ hành nghề y, thẻ hướng dẫn viên).
        </p>
      ) : (
        <ul className="space-y-2">
          {value.map((q, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-sc-line p-2.5">
              <span className="w-[150px] shrink-0 text-[13px] font-semibold text-sc-primary">{QUALIFICATION_KIND_LABEL[q.kind]}</span>
              {q.kind === 'DEGREE' ? (
                <ScSelect aria-label="Bằng cấp tối thiểu" value={q.name} onChange={(e) => update(i, { name: e.target.value })} className="h-9 min-w-[160px] flex-1">
                  {DEGREE_LEVELS.map((d) => <option key={d} value={d}>{DEGREE_LABEL[d]}</option>)}
                </ScSelect>
              ) : (
                <ScInput aria-label={QUALIFICATION_KIND_LABEL[q.kind]} value={q.name} maxLength={200} onChange={(e) => update(i, { name: e.target.value })}
                  placeholder={q.kind === 'MAJOR' ? 'VD: Kế toán, Y đa khoa' : q.kind === 'CERTIFICATION' ? 'VD: IELTS 6.5, ACCA' : 'VD: Chứng chỉ hành nghề khám chữa bệnh'}
                  className="h-9 min-w-[200px] flex-1" />
              )}
              <ScSelect aria-label="Mức yêu cầu" value={q.requirement} onChange={(e) => update(i, { requirement: e.target.value as SkillRequirement })} className="h-9 w-[120px]">
                <option value="REQUIRED">Bắt buộc</option>
                <option value="PREFERRED">Ưu tiên</option>
              </ScSelect>
              <button type="button" aria-label="Xoá yêu cầu" onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                className="rounded-lg p-1.5 text-sc-muted hover:bg-rose-50 hover:text-sc-danger-text">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-xs font-medium text-sc-danger-text">{error}</p>}
    </div>
  );
}

function Preview({ values, errors, onEdit }: { values: JobFormValues; errors: JobFormErrors; onEdit: (step: number) => void }) {
  const lines = (t: string) => t.split('\n').map((l) => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean);
  const required = values.skills.filter((s) => s.requirement === 'REQUIRED');
  const preferred = values.skills.filter((s) => s.requirement === 'PREFERRED');
  const problems = Object.values(errors).filter(Boolean);
  const salary = values.salaryMin || values.salaryMax
    ? formatSalaryRange(values.salaryMin ? Number(values.salaryMin) : null, values.salaryMax ? Number(values.salaryMax) : null) : 'Thoả thuận';
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-sc-primary"><Eye className="h-4 w-4" /> Xem trước như ứng viên thấy</div>
      {problems.length > 0 && (
        <div role="alert" className="rounded-xl bg-sc-error-bg p-3 text-[13px] text-sc-danger-text">
          Còn {problems.length} lỗi cần sửa trước khi gửi: {problems.join(' ')}
        </div>
      )}
      {values.skills.length === 0 && (
        <p className="rounded-xl bg-sc-match-bg p-3 text-[13px] text-sc-match-text">Tin chưa có kỹ năng: hệ thống sẽ không chấm được độ phù hợp của ứng viên.</p>
      )}
      <div className="rounded-2xl border border-sc-line p-5">
        <h2 className="text-[22px] font-bold text-sc-ink">{values.title || 'Chưa đặt tên vị trí'}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <ScBadge kind="info" icon={null}>{JOB_TYPE_LABEL[values.jobType]}</ScBadge>
          {values.field && <ScBadge kind="neutral" icon={null}>{values.field}</ScBadge>}
          {values.location && <ScBadge kind="neutral" icon={null}>{values.location}{values.isRemote ? ' · Remote' : ''}</ScBadge>}
          <ScBadge kind="score" icon={null}>{salary}</ScBadge>
        </div>
        <PreviewBlock title="Mô tả công việc" step={1} onEdit={onEdit}>
          <ul className="list-disc space-y-1 pl-5">{lines(values.description).map((l, i) => <li key={i}>{l}</li>)}</ul>
        </PreviewBlock>
        <PreviewBlock title="Yêu cầu" step={2} onEdit={onEdit}>
          <ul className="list-disc space-y-1 pl-5">{lines(values.requirements).map((l, i) => <li key={i}>{l}</li>)}</ul>
          {Number(values.experienceMonths) > 0 && <p className="mt-2">Kinh nghiệm tối thiểu: {values.experienceMonths} tháng</p>}
        </PreviewBlock>
        <PreviewBlock title="Kỹ năng" step={3} onEdit={onEdit}>
          <SkillList label="Bắt buộc" items={required} />
          <SkillList label="Ưu tiên" items={preferred} />
        </PreviewBlock>
        {values.qualifications.length > 0 && (
          <PreviewBlock title="Bằng cấp, chứng chỉ, giấy phép" step={4} onEdit={onEdit}>
            <ul className="space-y-1">
              {values.qualifications.map((q, i) => (
                <li key={i}><b>{QUALIFICATION_KIND_LABEL[q.kind]}:</b> {q.kind === 'DEGREE' ? DEGREE_LABEL[q.name as keyof typeof DEGREE_LABEL] ?? q.name : q.name}
                  {' '}<span className="text-sc-muted">({q.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'})</span></li>
              ))}
            </ul>
          </PreviewBlock>
        )}
        {values.benefits.trim() && (
          <PreviewBlock title="Quyền lợi" step={5} onEdit={onEdit}>
            <ul className="list-disc space-y-1 pl-5">{lines(values.benefits).map((l, i) => <li key={i}>{l}</li>)}</ul>
          </PreviewBlock>
        )}
      </div>
    </div>
  );
}

function PreviewBlock({ title, step, onEdit, children }: { title: string; step: number; onEdit: (s: number) => void; children: ReactNode }) {
  return (
    <section className="mt-5 border-t border-sc-line pt-4 text-[14px] text-sc-ink">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[15px] font-bold text-sc-primary">{title}</h3>
        <button type="button" onClick={() => onEdit(step)} className="text-[12px] font-semibold text-sc-primary hover:underline">Sửa</button>
      </div>
      {children}
    </section>
  );
}

function SkillList({ label, items }: { label: string; items: JobFormValues['skills'] }) {
  if (!items.length) return null;
  return (
    <p className="mb-2 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[13px] text-sc-muted">{label}:</span>
      {items.map((s) => (
        <span key={s.skillId} className="rounded-full border border-sc-primary/40 bg-white px-2.5 py-0.5 text-[12px] font-medium text-sc-primary">
          {s.name}
        </span>
      ))}
    </p>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[18px] font-bold text-sc-primary">{title}</h2>
      {hint && <p className="mb-4 mt-1 text-[13px] leading-relaxed text-sc-muted">{hint}</p>}
      {children}
    </section>
  );
}

function Labeled({ label, id, error, children }: { label: string; id: string; error?: string; children: ReactNode }) {
  return (
    <ScField label={label} htmlFor={id}>
      {children}
      {error && <p role="alert" className="text-xs font-medium text-sc-danger-text">{error}</p>}
    </ScField>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-sc-page p-2.5">
      <dd className="text-[20px] font-extrabold text-sc-primary">{value}</dd>
      <dt className="text-[11px] text-sc-muted">{label}</dt>
    </div>
  );
}

/** "Phân tích bằng AI": suggests skills from the job text; HR reviews before saving. */
function JdAssist({ values, onApply }: { values: JobFormValues; onApply: (skills: JobFormValues['skills']) => void }) {
  const toast = useToast();
  const analyze = useAnalyzeJob();
  const [result, setResult] = useState<JdAnalysis | null>(null);
  const ready = values.title.trim() && values.description.trim().length >= 30;

  function apply() {
    if (!result) return;
    const have = new Set(values.skills.map((s) => s.skillId));
    const added = result.skills.filter((s) => !have.has(s.skillId)).map((s) => ({
      skillId: s.skillId, name: s.name, requirement: s.requirement, minProficiency: null,
    }));
    onApply([...values.skills, ...added].slice(0, MAX_JOB_SKILLS));
    setResult(null);
  }

  return (
    <div className="rounded-xl border border-dashed border-sc-input-line/50 bg-sc-page/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[13px] text-sc-muted">
          <Sparkles className="h-4 w-4 text-sc-primary" /> AI đọc tiêu đề và mô tả để gợi ý kỹ năng. Bạn xem lại trước khi thêm.
        </p>
        <ScButton type="button" variant="outline" className="h-9 px-3 text-[13px]" disabled={!ready || analyze.isPending}
          onClick={() => analyze.mutate({ title: values.title, description: values.description, requirements: values.requirements },
            { onSuccess: setResult, onError: (e) => toast(e.message, 'danger') })}>
          {analyze.isPending ? 'Đang phân tích…' : 'Phân tích bằng AI'}
        </ScButton>
      </div>
      {!ready && (
        <p className="mt-2 text-[12px] text-sc-muted">
          Nút sáng lên khi tin có tiêu đề và mô tả từ 30 ký tự (bước 1–2; hiện {values.description.trim().length}/30). AI sẽ đọc tiêu đề, mô tả, yêu cầu và gợi ý kỹ năng bắt buộc / ưu tiên.
        </p>
      )}
      {result && (
        <div className="mt-3 space-y-2 text-[13px]">
          <p className="text-[12px] text-sc-muted">
            {result.method === 'DICTIONARY' ? 'Gợi ý theo từ điển kỹ năng của hệ thống (mô hình ngôn ngữ chưa sẵn sàng).' : 'Gợi ý của mô hình ngôn ngữ, đã đối chiếu với danh mục kỹ năng.'}
          </p>
          {result.warnings.map((w) => <p key={w} className="text-sc-match-text">⚠ {w}</p>)}
          <ul className="space-y-1">
            {result.skills.map((s) => (
              <li key={s.skillId}>
                <b>{s.name}</b> · {s.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}
                <span className="text-sc-muted"> — {s.reason}</span>
              </li>
            ))}
          </ul>
          {result.unmatched.length > 0 && <p className="text-sc-muted">Chưa có trong danh mục: {result.unmatched.join(', ')}</p>}
          <ScButton type="button" className="h-9 px-3 text-[13px]" onClick={apply} disabled={result.skills.length === 0}>Thêm các kỹ năng gợi ý</ScButton>
        </div>
      )}
    </div>
  );
}
