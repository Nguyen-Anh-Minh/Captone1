'use client';

import { useState } from 'react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useRemoveSkill, useSkillCatalog } from '../api/profile-api';
import type { StudentSkill } from '../types';
import { addableSkills, formatYears, PROFICIENCY_LABEL } from '../utils/skills';
import { AddSkillForm } from './add-skill-form';

export function SkillsSection({ skills }: { skills: StudentSkill[] }) {
  const catalog = useSkillCatalog();
  const remove = useRemoveSkill();
  const toast = useToast();
  const [pending, setPending] = useState<StudentSkill | null>(null);

  function confirmRemove() {
    if (!pending) return;
    remove.mutate(pending.id, {
      onSuccess: () => toast(`Đã xoá ${pending.name}`),
      onError: (error) => toast(error.message, 'danger'),
      onSettled: () => setPending(null),
    });
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold text-slate-900">Kỹ năng</h2>

      {skills.length === 0 ? (
        <EmptyState title="Chưa có kỹ năng" description="Thêm kỹ năng để hệ thống gợi ý việc làm phù hợp hơn." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {skills.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 py-2">
              <div>
                <span className="font-medium text-slate-800">{s.name}</span>
                <span className="ml-2 text-sm text-slate-500">{formatYears(s.years)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone="primary">{s.proficiency}/5 · {PROFICIENCY_LABEL[s.proficiency]}</Badge>
                <button onClick={() => setPending(s)} className="text-sm text-slate-500 hover:text-danger" aria-label={`Xoá ${s.name}`}>
                  Xoá
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-slate-100 pt-4">
        {catalog.isPending && <LoadingSkeleton rows={1} />}
        {catalog.isError && <ErrorState message={catalog.error.message} onRetry={() => catalog.refetch()} />}
        {catalog.isSuccess && <AddSkillForm options={addableSkills(catalog.data, skills)} />}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Xoá kỹ năng?"
        message={pending && <>Kỹ năng <strong>{pending.name}</strong> sẽ bị xoá khỏi hồ sơ.</>}
        confirmLabel="Xoá"
        danger
        loading={remove.isPending}
        onConfirm={confirmRemove}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
