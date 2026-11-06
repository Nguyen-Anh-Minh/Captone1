'use client';

import type { FormEvent } from 'react';
import { Save } from 'lucide-react';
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
      onSuccess: () => toast('Đã cập nhật hồ sơ thành công', 'success'),
      onError: (error) => toast(error.message, 'danger'),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-card border border-border bg-surface p-6">
      <div className="border-b border-border pb-3">
        <h2 className="text-base font-semibold text-main">Thông tin định hướng do bạn xác nhận</h2>
        <p className="mt-0.5 text-xs text-muted">
          Hãy đối chiếu nội dung trước khi dùng; tài khoản demo có thể chứa dữ liệu mẫu. Tiêu đề, chuyên ngành và địa điểm là mục tiêu của bạn, không tự suy ra từ CV.
        </p>
      </div>

      <Field label="Tiêu đề nghề nghiệp" id="headline" hint="Tối đa 200 ký tự">
        <Input
          id="headline"
          name="headline"
          defaultValue={profile.headline ?? ''}
          maxLength={200}
          placeholder="VD: Sinh viên năm 4 ngành CNTT · Định hướng Frontend"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Chuyên ngành / Lĩnh vực" id="field">
          <Input
            id="field"
            name="field"
            defaultValue={profile.field ?? ''}
            maxLength={120}
            placeholder="VD: Phát triển phần mềm Web"
          />
        </Field>
        <Field label="Địa điểm mong muốn" id="location">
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
          rows={5}
          placeholder="Mô tả tóm tắt kinh nghiệm làm việc, dự án tốt nghiệp, hoặc các công nghệ bạn đam mê tìm hiểu..."
        />
      </Field>

      <div className="flex justify-end pt-2 border-t border-border">
        <Button
          type="submit"
          variant="primary"
          loading={update.isPending}
          leftIcon={<Save className="h-4 w-4" strokeWidth={1.5} />}
        >
          Lưu thay đổi hồ sơ
        </Button>
      </div>
    </form>
  );
}

function text(form: FormData, name: string): string {
  return String(form.get(name) ?? '').trim();
}
