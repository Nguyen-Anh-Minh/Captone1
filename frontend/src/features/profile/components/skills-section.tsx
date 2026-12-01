'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Award, X } from 'lucide-react';
import { EmptyState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ScCard } from '@/components/sc/card';
import { useRemoveSkill } from '../api/profile-api';
import type { StudentSkill } from '../types';
import { formatYears } from '../utils/skills';

/** Dictionary categories (skills.category) in reading order; anything else falls under "Kỹ năng khác". */
const GROUPS: [key: string, label: string][] = [
  ['Language', 'Ngôn ngữ lập trình'],
  ['Framework', 'Framework & thư viện'],
  ['Tool', 'Công cụ & nền tảng'],
  ['Cloud', 'Cloud & hạ tầng'],
  ['Domain', 'Chuyên môn ngành'],
  ['Soft skill', 'Kỹ năng mềm'],
];

/**
 * Profile skills (Candidate redesign 2026-11-28): grouped by the dictionary category, as chips. No per-skill
 * "Chưa kiểm tra" badge, no "Đã kiểm tra x/y" counter, no repeated "Đánh giá" links (PO request 2): the profile shows
 * what the student can do; checking knowledge stays on /assessments (one button in the profile header). Hiding the
 * status here does NOT mark any skill as verified, and matching is unchanged.
 */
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
  const groups = useMemo(() => {
    const known = new Set(GROUPS.map(([k]) => k));
    const out = GROUPS.map(([k, label]) => ({ label, items: skills.filter((x) => x.category === k) }));
    out.push({ label: 'Kỹ năng khác', items: skills.filter((x) => !x.category || !known.has(x.category)) });
    return out.filter((g) => g.items.length > 0);
  }, [skills]);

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
      <p className="mt-0.5 text-[12px] text-sc-muted">Lấy từ CV của bạn, nhóm theo từ điển kỹ năng.</p>

      {skills.length === 0 && otherSkills.length > 0 ? null : skills.length === 0 ? (
        <EmptyState
          className="mt-3 p-5"
          icon={<Award className="h-5 w-5" strokeWidth={1.5} />}
          title={hasParsedCv ? 'CV chưa có kỹ năng nhận diện được' : 'Chưa có CV đã phân tích'}
          description={hasParsedCv ? 'Không tìm thấy kỹ năng trong CV.' : 'Tải CV lên để hiện kỹ năng.'}
        />
      ) : (
        <div className="mt-3 space-y-3">
          {groups.map((g) => (
            <div key={g.label}>
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">{g.label}</h3>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {g.items.map((s) => (
                  <li key={s.id} className="group inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1 text-[13px] font-medium text-slate-800 transition-colors duration-fast hover:border-slate-300">
                    <span className="min-w-0 break-words">{s.name}</span>
                    {formatYears(s.years) && <span className="text-[12px] font-normal text-sc-muted">· {formatYears(s.years)}</span>}
                    {skillExtra?.(s.id)}
                    <button
                      type="button"
                      onClick={() => setPending(s)}
                      className="rounded-full p-1 text-slate-400 opacity-60 transition hover:bg-sc-error-bg hover:text-sc-danger-text hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Xoá ${s.name}`}
                    >
                      <X className="h-3 w-3" strokeWidth={2} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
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
