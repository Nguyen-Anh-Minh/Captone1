'use client';

import { useState, type ReactNode } from 'react';
import { Award, X } from 'lucide-react';
import { EmptyState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ScCard } from '@/components/sc/card';
import { useRemoveSkill } from '../api/profile-api';
import type { StudentSkill } from '../types';
import { formatYears } from '../utils/skills';

export function SkillsSection({ skills, hasParsedCv, skillExtra, summary, otherSkills = [] }: {
  skills: StudentSkill[];
  hasParsedCv: boolean;
  skillExtra?: (skillId: number) => ReactNode;
  summary?: ReactNode;
  /** Skills the CV lists that the dictionary does not know (ADR-0008), shown as written; not used for matching. */
  otherSkills?: string[];
}) {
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
    <ScCard className="p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[16px] font-bold text-sc-primary">Kỹ năng ({skills.length})</h2>
        {summary && <span className="text-[12px] text-sc-muted">{summary}</span>}
      </div>
      <p className="mt-0.5 text-[12px] text-sc-muted">Lấy từ CV. Có trong CV chưa có nghĩa là đã được đánh giá trình độ.</p>

      {skills.length === 0 && otherSkills.length > 0 ? null : skills.length === 0 ? (
        <EmptyState
          className="mt-3 p-5"
          icon={<Award className="h-5 w-5" strokeWidth={1.5} />}
          title={hasParsedCv ? 'CV chưa có kỹ năng nhận diện được' : 'Chưa có CV đã phân tích'}
          description={hasParsedCv ? 'Không tìm thấy kỹ năng trong CV.' : 'Tải CV lên để hiện kỹ năng.'}
        />
      ) : (
        <ul className="mt-3 max-h-[420px] divide-y divide-sc-line overflow-y-auto pr-1">
          {skills.map((s) => (
            <li key={s.id} className="group flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 truncate text-[14px] font-medium text-sc-ink">
                {s.name}
                {formatYears(s.years) && <span className="ml-1.5 text-[12px] font-normal text-sc-muted">{formatYears(s.years)}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {skillExtra?.(s.id)}
                <button
                  type="button"
                  onClick={() => setPending(s)}
                  className="rounded-full p-1 text-sc-chip-text opacity-0 transition hover:bg-sc-error-bg hover:text-sc-danger-text focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={`Xoá ${s.name}`}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {otherSkills.length > 0 && (
        <div className="mt-4 border-t border-sc-line pt-3">
          <h3 className="text-[13px] font-semibold text-sc-ink">Kỹ năng khác ghi trong CV ({otherSkills.length})</h3>
          <p className="mt-0.5 text-[12px] text-sc-muted">Giữ nguyên như CV viết. Chưa có trong từ điển kỹ năng nên chưa dùng để tính độ phù hợp.</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {otherSkills.map((name) => (
              <li key={name} className="rounded-full border border-sc-line bg-sc-surface px-2.5 py-1 text-[12px] text-sc-ink">{name}</li>
            ))}
          </ul>
        </div>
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
    </ScCard>
  );
}
