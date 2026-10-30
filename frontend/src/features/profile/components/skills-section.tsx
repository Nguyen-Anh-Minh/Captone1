'use client';

import { useState } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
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
      onSuccess: () => toast(`Đã xoá kỹ năng ${pending.name}`, 'success'),
      onError: (error) => toast(error.message, 'danger'),
      onSettled: () => setPending(null),
    });
  }

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-6">
      <div className="border-b border-border pb-3">
        <h2 className="text-base font-semibold text-main">Danh mục Kỹ năng đã có</h2>
        <p className="mt-0.5 text-xs text-muted">
          Khai báo mức độ thành thạo và kinh nghiệm để thuật toán OKF đối chiếu chính xác với các tin tuyển dụng.
        </p>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          icon={<Award className="h-6 w-6" strokeWidth={1.5} />}
          title="Chưa có kỹ năng nào trong hồ sơ"
          description="Hãy thêm các ngôn ngữ lập trình, thư viện, hoặc công cụ bạn đã từng sử dụng để tăng độ chính xác khi gợi ý việc."
        />
      ) : (
        <ul className="divide-y divide-border/70">
          {skills.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <span className="font-semibold text-main text-sm block truncate">{s.name}</span>
                <span className="text-xs text-muted block">{formatYears(s.years)}</span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Badge tone="primary">
                  Cấp độ {s.proficiency}/5 · {PROFICIENCY_LABEL[s.proficiency]}
                </Badge>
                <button
                  onClick={() => setPending(s)}
                  className="rounded-control p-1 text-muted hover:bg-slate-100 hover:text-danger transition-colors cursor-pointer"
                  aria-label={`Xoá ${s.name}`}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Form thêm kỹ năng */}
      <div className="border-t border-border pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
          Thêm kỹ năng mới vào hồ sơ
        </h3>
        {catalog.isPending && <LoadingSkeleton rows={1} />}
        {catalog.isError && <ErrorState message={catalog.error.message} onRetry={() => catalog.refetch()} />}
        {catalog.isSuccess && <AddSkillForm options={addableSkills(catalog.data, skills)} />}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Xác nhận xoá kỹ năng?"
        message={
          pending && (
            <>
              Kỹ năng <strong>{pending.name}</strong> sẽ bị gỡ khỏi hồ sơ. Bạn vẫn có thể thêm lại bất cứ lúc nào.
            </>
          )
        }
        confirmLabel="Xoá kỹ năng"
        danger
        loading={remove.isPending}
        onConfirm={confirmRemove}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
