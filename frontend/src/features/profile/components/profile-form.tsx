'use client';

import type { FormEvent } from 'react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { useUpdateProfile } from '../api/profile-api';
import type { ProfileInput, StudentProfile } from '../types';
import { SectorOptions } from '@/components/sc/sector-options';
import { SECTOR_LIST_ID } from '@/config/sectors';

const SUMMARY_MAX = 4000;

/** Career goals form, shown inside the "Mong muốn công việc" card when the student edits it. */
export function ProfileForm({ profile, onDone }: { profile: StudentProfile; onDone?: () => void }) {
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
      onSuccess: () => {
        toast('Đã cập nhật hồ sơ thành công', 'success');
        onDone?.();
      },
      onError: (error) => toast(error.message, 'danger'),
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
