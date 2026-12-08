import type { DataSufficiency, EligibilityStatus, MatchCriterion, MatchExplanation, MatchRequirement } from '@/types/match';
import { cn } from '@/utils/cn';

/**
 * One matching view for every industry (MASTER PROMPT ADDENDUM §9), for students and HR alike:
 * one easy score and the job's skills in three groups —
 *   green  "Phù hợp"       the profile has the skill (same name or a confirmed other name of it);
 *   amber  "Liên quan"     related or transferable skill, or the skill is there but more is needed;
 *   red    "Còn thiếu"     nothing in the profile for it.
 * No levels, score ranges, evidence coverage or scoring formula on screen. Degree / certificate / licence
 * requirements are listed apart so a high score never hides one that is missing.
 */
export type SkillTone = 'MATCHED' | 'RELATED' | 'MISSING';

export const SKILL_TONE: Record<SkillTone, { title: string; hint: string; pill: string; dot: string }> = {
  MATCHED: { title: 'Kỹ năng phù hợp', hint: 'Có trong CV hoặc hồ sơ', pill: 'bg-sc-success-bg text-sc-success-text border-sc-success-text/40', dot: 'bg-sc-success-text' },
  RELATED: { title: 'Kỹ năng liên quan', hint: 'Có nền tảng gần, cần bổ sung kỹ năng cụ thể', pill: 'bg-sc-match-bg text-sc-match-text border-sc-match-text/30', dot: 'bg-[#C9A227]' },
  MISSING: { title: 'Còn thiếu trong hồ sơ', hint: 'Hồ sơ chưa có kỹ năng này', pill: 'bg-sc-error-bg text-sc-danger-text border-sc-danger-text/40', dot: 'bg-sc-danger-text' },
};

const NEAR = new Set(['RELATED_SKILL', 'TRANSFERABLE_SKILL', 'PREREQUISITE']);
const SAME = new Set(['EXACT_MATCH', 'ALIAS_MATCH']);

/** Tone of one job skill from the engine's requirement status (the only place this mapping lives). */
export function skillTone(item: MatchRequirement): SkillTone {
  if (item.matchType && NEAR.has(item.matchType)) return 'RELATED';
  if (item.status === 'SATISFIED' || item.status === 'VERIFICATION_REQUIRED') return 'MATCHED';
  if (item.status === 'PARTIALLY_SATISFIED') return 'RELATED';
  if (item.matchType && SAME.has(item.matchType)) return 'RELATED'; // has it, the job asks more
  return 'MISSING';
}

export interface SkillGroups { MATCHED: MatchRequirement[]; RELATED: MatchRequirement[]; MISSING: MatchRequirement[] }

export function groupSkills(criteria: MatchCriterion[] | undefined | null): SkillGroups {
  const items = (criteria ?? []).find((c) => c.criterion === 'skills')?.items ?? [];
  const out: SkillGroups = { MATCHED: [], RELATED: [], MISSING: [] };
  for (const i of items) out[skillTone(i)].push(i);
  for (const k of Object.keys(out) as SkillTone[]) out[k].sort((a, b) => Number(b.requirement === 'REQUIRED') - Number(a.requirement === 'REQUIRED'));
  return out;
}

const nameOf = (i: MatchRequirement) => i.skill ?? i.name ?? '';

/** One score; "chưa đủ dữ liệu" instead of a number when the CV gives too little to judge. */
export function ScMatchScore({ score, sufficiency, compact, className }: {
  score: number | null | undefined; sufficiency?: DataSufficiency | null; compact?: boolean; className?: string;
}) {
  const unknown = score == null || sufficiency === 'INSUFFICIENT';
  if (compact) {
    return <span className={cn('text-[13px] font-bold', className)}>{unknown ? 'Chưa đủ dữ liệu' : `${Math.round(score)}% phù hợp`}</span>;
  }
  return (
    <div className={className}>
      <p className="text-[13px] text-sc-muted">Mức độ phù hợp</p>
      <p className="text-[30px] font-extrabold leading-tight text-sc-primary">{unknown ? 'Chưa đủ dữ liệu' : `${Math.round(score)}%`}</p>
      {unknown && <p className="text-[12px] text-sc-muted">CV chưa cho đủ thông tin để đánh giá. Cập nhật CV để có kết quả.</p>}
    </div>
  );
}

/** The job's skills in three colour groups. With `showEmpty` false, empty groups are hidden. */
export function ScSkillGroups({ groups, showEmpty = false, className }: { groups: SkillGroups; showEmpty?: boolean; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {(['MATCHED', 'RELATED', 'MISSING'] as SkillTone[]).map((tone) => {
        const list = groups[tone];
        if (!list.length && !showEmpty) return null;
        const t = SKILL_TONE[tone];
        return (
          <div key={tone}>
            <p className="flex items-center gap-2 text-[13px] font-semibold text-sc-ink">
              <span className={cn('h-2 w-2 rounded-full', t.dot)} aria-hidden="true" />{t.title} ({list.length})
            </p>
            {list.length ? (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {list.map((i) => (
                  <li key={nameOf(i)} title={i.via ? `Liên quan qua: ${i.via}` : undefined}
                    className={cn('rounded-full border px-2.5 py-0.5 text-[12px] font-medium', t.pill)}>
                    {nameOf(i)}{i.requirement === 'REQUIRED' ? ' *' : ''}
                    {tone === 'RELATED' && i.via ? <span className="font-normal opacity-80"> · qua {i.via}</span> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1 text-[12px] text-sc-muted">Không có</p>}
          </div>
        );
      })}
    </div>
  );
}

const QUALIFICATION_STATUS: Record<string, { label: string; className: string }> = {
  MET: { label: 'Đáp ứng', className: 'bg-sc-success-bg text-sc-success-text' },
  NOT_MET: { label: 'Chưa đáp ứng', className: 'bg-sc-error-bg text-sc-danger-text' },
  CHECK: { label: 'Cần bổ sung thông tin', className: 'bg-sc-match-bg text-sc-match-text' },
};

/** Degree, major, certificate and licence requirements of the job, each with a plain status. */
export function ScQualificationList({ criteria }: { criteria: MatchCriterion[] | undefined | null }) {
  const items = (criteria ?? []).filter((c) => c.criterion === 'education' || c.criterion === 'certification').flatMap((c) => c.items);
  if (!items.length) return null;
  return (
    <div>
      <p className="text-[13px] font-semibold text-sc-ink">Bằng cấp, chứng chỉ, giấy phép</p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((i, k) => {
          const s = i.status === 'SATISFIED' ? 'MET' : i.status === 'NOT_SATISFIED' ? 'NOT_MET' : 'CHECK';
          return (
            <li key={`${nameOf(i)}-${k}`} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="text-sc-ink">{nameOf(i)}{i.requirement === 'REQUIRED' ? <b className="text-sc-danger-text"> (bắt buộc)</b> : ''}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', QUALIFICATION_STATUS[s].className)}>{QUALIFICATION_STATUS[s].label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const ELIGIBILITY: Record<EligibilityStatus, { label: string; className: string }> = {
  REQUIREMENTS_MET: { label: 'Đáp ứng yêu cầu bắt buộc', className: 'bg-sc-success-bg text-sc-success-text border-sc-success-text/40' },
  VERIFICATION_REQUIRED: { label: 'Cần xác minh yêu cầu bắt buộc', className: 'bg-sc-match-bg text-sc-match-text border-sc-match-text/30' },
  INSUFFICIENT_DATA: { label: 'Chưa có bằng chứng cho yêu cầu bắt buộc', className: 'bg-sc-match-bg text-sc-match-text border-sc-match-text/30' },
  REQUIREMENTS_NOT_MET: { label: 'Chưa đáp ứng yêu cầu bắt buộc', className: 'bg-sc-error-bg text-sc-danger-text border-sc-danger-text/40' },
};

export function ScEligibilityBadge({ status, className }: { status: EligibilityStatus | null | undefined; className?: string }) {
  if (!status) return null;
  const e = ELIGIBILITY[status];
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold', e.className, className)}>{e.label}</span>;
}

/** Compact "3 phù hợp · 1 liên quan · 2 còn thiếu" line for lists and cards. */
export function ScSkillCounts({ groups, className }: { groups: SkillGroups; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]', className)}>
      {(['MATCHED', 'RELATED', 'MISSING'] as SkillTone[]).map((t) => (
        <span key={t} className="inline-flex items-center gap-1.5 text-sc-ink">
          <span className={cn('h-2 w-2 rounded-full', SKILL_TONE[t].dot)} aria-hidden="true" />
          {groups[t].length} {t === 'MATCHED' ? 'phù hợp' : t === 'RELATED' ? 'liên quan' : 'còn thiếu'}
        </span>
      ))}
    </span>
  );
}

/** okf-2.2: extra points on top of the fit score (experience, projects, certificates). Nothing shown when there are none. */
export function ScBonusList({ bonus }: { bonus: MatchExplanation['bonus'] | undefined }) {
  if (!bonus || !bonus.items.length) return null;
  return (
    <div>
      <p className="text-[13px] font-semibold text-sc-ink">
        Điểm cộng <span className="font-normal text-sc-muted">(+{Math.round(bonus.points * 100)} điểm, tối đa +{Math.round(bonus.cap * 100)}; không có thì không bị trừ)</span>
      </p>
      <ul className="mt-1.5 space-y-1">
        {bonus.items.map((i) => (
          <li key={i.reason} className="flex items-start justify-between gap-2 text-[13px] text-sc-ink">
            <span>{i.reason}</span>
            <span className="shrink-0 rounded-full bg-sc-success-bg px-2 py-0.5 text-[11px] font-semibold text-sc-success-text">+{Math.round(i.points * 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
