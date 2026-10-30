'use client';

import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { useUpsertSkill } from '../api/profile-api';
import { PROFICIENCY_LEVELS, type CatalogSkill } from '../types';
import { PROFICIENCY_LABEL } from '../utils/skills';

export function AddSkillForm({ options }: { options: CatalogSkill[] }) {
  const upsert = useUpsertSkill();
  const toast = useToast();

  if (options.length === 0) {
    return (
      <p className="text-xs text-muted bg-[#FAF9F6] p-3 rounded-control border border-border">
        Bạn đã thêm tất cả các kỹ năng hiện có trong danh mục hệ thống.
      </p>
    );
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const years = String(form.get('years') ?? '').trim();
    upsert.mutate(
      {
        skillId: Number(form.get('skillId')),
        proficiency: Number(form.get('proficiency')),
        years: years ? Number(years) : undefined,
      },
      {
        onSuccess: () => {
          toast('Đã thêm kỹ năng vào hồ sơ', 'success');
          formEl.reset();
        },
        onError: (error) => toast(error.message, 'danger'),
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      className="grid items-end gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_auto]"
    >
      <Field label="Kỹ năng" id="skillId" required>
        <Select id="skillId" name="skillId" required defaultValue="">
          <option value="" disabled>
            Chọn kỹ năng từ danh mục
          </option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.canonicalName}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Mức độ thành thạo" id="proficiency" required>
        <Select id="proficiency" name="proficiency" defaultValue="3">
          {PROFICIENCY_LEVELS.map((p) => (
            <option key={p} value={p}>
              {p} – {PROFICIENCY_LABEL[p]}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Số năm" id="years">
        <Input
          id="years"
          name="years"
          type="number"
          min={0}
          max={50}
          step={0.5}
          placeholder="Tùy chọn"
        />
      </Field>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="secondary"
          size="md"
          loading={upsert.isPending}
          leftIcon={<Plus className="h-4 w-4" strokeWidth={1.5} />}
          className="w-full sm:w-auto"
        >
          Thêm
        </Button>
      </div>
    </form>
  );
}
