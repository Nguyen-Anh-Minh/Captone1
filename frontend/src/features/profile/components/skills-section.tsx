'use client';

import { useState } from 'react';
import { Award, FileCheck2, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useRemoveSkill } from '../api/profile-api';
import type { StudentSkill } from '../types';
import { formatYears } from '../utils/skills';

export function SkillsSection({ skills, hasParsedCv }: { skills: StudentSkill[]; hasParsedCv: boolean }) {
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
        <h2 className="text-base font-semibold text-main">Kỹ năng trong hồ sơ</h2>
        <p className="mt-0.5 text-xs text-muted">
          Kỹ năng được đồng bộ tự động từ CV đã phân tích.
        </p>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          icon={<Award className="h-6 w-6" strokeWidth={1.5} />}
          title={hasParsedCv ? 'CV chưa có kỹ năng nhận diện được' : 'Chưa có CV đã phân tích'}
          description={hasParsedCv
            ? 'Không tìm thấy kỹ năng trong các mục kỹ năng/ngoại ngữ của CV.'
            : 'Danh sách kỹ năng sẽ trống cho đến khi bạn tải CV lên và AI phân tích thành công.'}
        />
      ) : (
        <ul className="divide-y divide-border/70">
          {skills.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <span className="font-semibold text-main text-sm block truncate">{s.name}</span>
                {formatYears(s.years) && <span className="text-xs text-muted block">{formatYears(s.years)}</span>}
                <span className="text-xs text-muted inline-flex items-center gap-1">
                  {s.sourceCvVersionId ? <><FileCheck2 className="h-3 w-3" /> Có trong CV</> : 'Nguồn chưa được xác minh'}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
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
