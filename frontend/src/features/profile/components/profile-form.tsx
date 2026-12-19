'use client';

import { useState, type FormEvent } from 'react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { useUpdateProfile } from '../api/profile-api';
import {
  CAREER_LEVEL_LABEL, EMPLOYMENT_TYPE_LABEL, type CareerLevel, type EmploymentType, type ProfileInput, type StudentProfile,
} from '../types';
import { SectorOptions } from '@/components/sc/sector-options';
import { SECTOR_LIST_ID } from '@/config/sectors';
import { groupThousands, onlyDigits } from '@/utils/format';

const SUMMARY_MAX = 4000;
/** 2 billion VND/month, the Core limit (UpdateProfileDto MAX_SALARY). */
const MAX_SALARY = 2_000_000_000;

/** "15.000.000" (VND, dots as thousand separators like every salary box) -> 15000000; empty -> null; too big -> undefined. */
function vnd(raw: string): number | null | undefined {
  const digits = onlyDigits(raw);
  if (!digits) return null;
  const n = Number(digits);
  return n <= MAX_SALARY ? n : undefined;
}
const shown = (v: number | null | undefined) => (v == null ? '' : groupThousands(String(v)));
/** Keeps the dots while typing (uncontrolled input). */
const regroup = (e: FormEvent<HTMLInputElement>) => { e.currentTarget.value = groupThousands(onlyDigits(e.currentTarget.value).slice(0, 10)); };

/** Career goals form, shown inside the "Mong muốn công việc" card when the student edits it. */
export function ProfileForm({ profile, onDone }: { profile: StudentProfile; onDone?: () => void }) {
  const update = useUpdateProfile();
  const toast = useToast();
  const [salaryError, setSalaryError] = useState<string | undefined>();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const min = vnd(text(form, 'salaryMin'));
    const max = vnd(text(form, 'salaryMax'));
    if (min === undefined || max === undefined) { setSalaryError('Mức lương tối đa 2.000.000.000 đồng/tháng.'); return; }
    if (min != null && max != null && max < min) { setSalaryError('Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.'); return; }
    setSalaryError(undefined);
    const input: ProfileInput = {
      headline: text(form, 'headline'),
      field: text(form, 'field'),
      location: text(form, 'location'),
      summary: text(form, 'summary'),
      desiredSalaryMin: min,
      desiredSalaryMax: max,
      careerLevel: (text(form, 'careerLevel') || null) as CareerLevel | null,
      employmentType: (text(form, 'employmentType') || null) as EmploymentType | null,
    };
    update.mutate(input, {
      onSuccess: () => {
        toast('Đã cập nhật hồ sơ thành công', 'success');
        onDone?.();
      },
      onError: (error) => { toast(error.message, 'danger'); if (/lương/i.test(error.message)) setSalaryError(error.message); },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Vị trí công việc mong muốn" id="headline" hint="Tối đa 200 ký tự">
        <Input
          id="headline"
          name="headline"
          defaultValue={profile.headline ?? ''}
          maxLength={200}
          placeholder="VD: Sinh viên năm 4 ngành CNTT · Định hướng Frontend"
        />
      </Field>

      <div className="grid gap-4">
        <Field label="Chuyên ngành / Lĩnh vực" id="field">
          <Input
            id="field"
            name="field"
            list={SECTOR_LIST_ID}
            defaultValue={profile.field ?? ''}
            maxLength={120}
            placeholder="Chọn nhóm ngành, VD: Công nghệ thông tin"
          />
          <SectorOptions />
        </Field>
        <Field label="Địa điểm" id="location">
          <Input
            id="location"
            name="location"
            defaultValue={profile.location ?? ''}
            maxLength={120}
            placeholder="VD: Đà Nẵng / Từ xa"
          />
        </Field>
      </div>

      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-medium text-slate-700">Mức lương mong muốn (VND/tháng)</legend>
        <div className="grid grid-cols-2 gap-3">
          <Input id="salaryMin" name="salaryMin" inputMode="numeric" defaultValue={shown(profile.desiredSalaryMin)} onInput={regroup}
            placeholder="Từ, VD: 10.000.000" aria-label="Lương tối thiểu (VND)" aria-invalid={Boolean(salaryError)}
            aria-describedby={salaryError ? 'salary-error' : undefined} />
          <Input id="salaryMax" name="salaryMax" inputMode="numeric" defaultValue={shown(profile.desiredSalaryMax)} onInput={regroup}
            placeholder="Đến, VD: 15.000.000" aria-label="Lương tối đa (VND)" aria-invalid={Boolean(salaryError)}
            aria-describedby={salaryError ? 'salary-error' : undefined} />
        </div>
        {salaryError && <p id="salary-error" role="alert" className="text-xs font-medium text-danger">{salaryError}</p>}
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Cấp bậc mong muốn" id="careerLevel">
          <Select id="careerLevel" name="careerLevel" defaultValue={profile.careerLevel ?? ''}>
            <option value="">Chưa chọn</option>
            {(Object.keys(CAREER_LEVEL_LABEL) as CareerLevel[]).map((k) => <option key={k} value={k}>{CAREER_LEVEL_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="Hình thức làm việc" id="employmentType">
          <Select id="employmentType" name="employmentType" defaultValue={profile.employmentType ?? ''}>
            <option value="">Chưa chọn</option>
            {(Object.keys(EMPLOYMENT_TYPE_LABEL) as EmploymentType[]).map((k) => <option key={k} value={k}>{EMPLOYMENT_TYPE_LABEL[k]}</option>)}
          </Select>
        </Field>
      </div>

      <Field label="Giới thiệu bản thân & Mục tiêu nghề nghiệp" id="summary">
        <Textarea
          id="summary"
          name="summary"
          defaultValue={profile.summary ?? ''}
          maxLength={SUMMARY_MAX}
          rows={4}
          placeholder="Mô tả tóm tắt kinh nghiệm làm việc, dự án tốt nghiệp, hoặc các công nghệ bạn đam mê tìm hiểu..."
        />
      </Field>

      <div className="flex gap-2.5">
        <ScButton type="submit" variant="primary" disabled={update.isPending} className="flex-1">
          {update.isPending ? 'Đang lưu…' : 'Lưu'}
        </ScButton>
        {onDone && <ScButton type="button" variant="outline" onClick={onDone}>Huỷ</ScButton>}
      </div>
    </form>
  );
}

function text(form: FormData, name: string): string {
  return String(form.get(name) ?? '').trim();
}
