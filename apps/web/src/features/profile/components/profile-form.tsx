'use client';

import type { FormEvent } from 'react';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { useUpdateProfile } from '../api/profile-api';
import type { ProfileInput, StudentProfile } from '../types';

const SUMMARY_MAX = 4000;

export function ProfileForm({ profile }: { profile: StudentProfile }) {
  const update = useUpdateProfile();
  const toast = useToast();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input: ProfileInput = {
      headline: text(form, 'headline'),
      field: text(form, 'field'),
      location: text(form, 'location'),
      summary: text(form, 'summary'),
    };
    update.mutate(input, {
      onSuccess: () => toast('Đã lưu hồ sơ'),
      onError: (error) => toast(error.message, 'danger'),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold text-slate-900">Thông tin chung</h2>
      <Field label="Tiêu đề" id="headline">
        <Input id="headline" name="headline" defaultValue={profile.headline ?? ''} maxLength={200} placeholder="VD: Sinh viên năm 4 ngành CNTT" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Lĩnh vực" id="field">
          <Input id="field" name="field" defaultValue={profile.field ?? ''} maxLength={120} placeholder="VD: Phát triển phần mềm" />
        </Field>
        <Field label="Địa điểm" id="location">
          <Input id="location" name="location" defaultValue={profile.location ?? ''} maxLength={120} placeholder="VD: Đà Nẵng" />
        </Field>
      </div>
      <Field label="Giới thiệu" id="summary">
        <Textarea id="summary" name="summary" defaultValue={profile.summary ?? ''} maxLength={SUMMARY_MAX} rows={5} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>Lưu hồ sơ</Button>
      </div>
    </form>
  );
}

/** Empty inputs are sent as "" so a field can be cleared. */
function text(form: FormData, name: string): string {
  return String(form.get(name) ?? '').trim();
}
