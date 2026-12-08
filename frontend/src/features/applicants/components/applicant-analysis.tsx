'use client';

import { History, Info, ShieldAlert, Sparkles } from 'lucide-react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { APPLICATION_STATUS_LABEL } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import {
  groupSkills, ScEligibilityBadge, ScMatchScore, ScBonusList, ScQualificationList, ScSkillCounts, ScSkillGroups,
} from '@/components/sc/match-explanation';
import { cn } from '@/utils/cn';
import { scoreTone } from '@/utils/tone';
import { GAP_ANSWER_LABEL, gapKey } from '@/features/profile/api/gap-answers-api';
import { gapItems } from '@/features/profile/components/gap-answers-panel';
import { useApplicantRanking } from '../api/applicants-api';
import type { ApplicantDetail } from '../types';

const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/**
 * HR candidate detail — "Phân tích mức phù hợp": the same OKF explanation as the AI ranking page (score range, data
 * sufficiency, mandatory requirements, skill groups, qualifications, limitations) for THIS application. It reuses the
 * job's ranking query, so opening several candidates of one job costs one AI call. Advisory only: it never moves an
 * application and the decision stays with HR.
 */
export function ApplicantAnalysis({ applicant: a }: { applicant: ApplicantDetail }) {
  const ranking = useApplicantRanking(a.jobId);
  const item = ranking.data
    ? [...ranking.data.items, ...ranking.data.insufficientData].find((r) => r.applicationId === a.id) ?? null
    : null;
  const unscored = ranking.data?.unscored.some((u) => u.applicationId === a.id) ?? false;
  const rank = item && ranking.data ? ranking.data.items.findIndex((r) => r.applicationId === a.id) + 1 : 0;

  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-sc-primary">
          <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />Phân tích mức phù hợp
        </h2>
        {rank > 0 && ranking.data && (
          <span className="text-[13px] text-sc-muted">Xếp hạng {rank}/{ranking.data.items.length} ứng viên của tin này</span>
        )}
      </div>

      {ranking.isPending && <div className="mt-4"><LoadingSkeleton rows={2} /></div>}
      {ranking.isError && (
        <p className="mt-3 text-[14px] text-sc-muted">
          Chưa lấy được phân tích từ AI ({ranking.error.message}). Hồ sơ và CV bên trên vẫn xem được bình thường.
        </p>
      )}
      {ranking.data && !item && (
        <p className="mt-3 text-[14px] text-sc-muted">
          {unscored
            ? 'CV của ứng viên đang được đọc hoặc đọc chưa thành công nên chưa có phân tích. Hãy xem CV trực tiếp.'
            : 'Đơn này không nằm trong danh sách được AI chấm (đã rút hoặc đã đóng).'}
        </p>
      )}

      {item && (() => {
        const groups = groupSkills(item.criteria);
        const insufficient = item.dataSufficiency === 'INSUFFICIENT';
        return (
          <div className="mt-4 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className={cn('rounded-xl px-3 py-1.5', insufficient || item.overallScore == null ? 'bg-sc-page text-sc-muted' : scoreTone(item.overallScore).pill)}>
                <ScMatchScore score={item.overallScore ?? item.score} sufficiency={item.dataSufficiency} />
              </span>
              <ScEligibilityBadge status={item.eligibilityStatus} />
              {item.scoreRange && (
                <span className="text-[12px] text-sc-muted">Khoảng tin cậy {item.scoreRange[0]}–{item.scoreRange[1]}</span>
              )}
            </div>
            <ScSkillCounts groups={groups} />
            <ScSkillGroups groups={groups} showEmpty />
            <ScQualificationList criteria={item.criteria} />
            <ScBonusList bonus={item.bonus} />
            <DeclaredAnswers applicant={a} criteria={item.criteria} />
            {item.eligibilityReasons.length > 0 && (
              <ul className="space-y-1 text-[13px] text-sc-ink">
                {item.eligibilityReasons.map((r) => (
                  <li key={r} className="flex gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-muted" aria-hidden="true" />{r}</li>
                ))}
              </ul>
            )}
            {item.limitations.length > 0 && (
              <div className="rounded-xl bg-sc-page px-4 py-3 text-[13px]">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-sc-ink"><ShieldAlert className="h-4 w-4" aria-hidden="true" />Giới hạn của phân tích</p>
                <ul className="list-disc space-y-0.5 pl-5 text-sc-muted">{item.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line pt-3">
              <p className="text-[12px] text-sc-muted">
                Gợi ý của AI ({item.okfVersion}), chỉ hỗ trợ quyết định; không tự loại ứng viên. Kỹ năng &quot;cần xác minh&quot; nên hỏi lại khi phỏng vấn.
              </p>
              <ScButton href={`/employer/ranking?jobId=${a.jobId}`} variant="outline" className="h-9 text-[13px]">So sánh với ứng viên khác</ScButton>
            </div>
          </div>
        );
      })()}
    </ScCard>
  );
}

/** The candidate's own answers for THIS job's missing / to-verify requirements, clearly labelled as self-declared. */
function DeclaredAnswers({ applicant: a, criteria }: { applicant: ApplicantDetail; criteria: Parameters<typeof gapItems>[0] }) {
  const byKey = new Map((a.gapAnswers ?? []).map((g) => [`${g.kind}:${gapKey(g.item)}`, g]));
  const rows = gapItems(criteria).flatMap((i) => {
    const g = byKey.get(`${i.kind}:${gapKey(i.item)}`);
    return g ? [{ ...i, answer: g }] : [];
  });
  if (!rows.length) return null;
  return (
    <div className="rounded-xl border border-dashed border-sc-line px-4 py-3">
      <p className="text-[13px] font-semibold text-sc-ink">Ứng viên tự khai <span className="font-normal text-sc-muted">(chưa xác minh, không tính vào điểm)</span></p>
      <ul className="mt-1.5 space-y-1 text-[13px]">
        {rows.map((r) => (
          <li key={`${r.kind}:${r.item}`}>
            <span className="font-medium text-sc-ink">{r.item}</span>: {GAP_ANSWER_LABEL[r.answer.answer]}
            {r.answer.note && <span className="text-sc-muted"> — {r.answer.note}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Status changes with HR notes, oldest first (application_status_history). */
export function ApplicantHistory({ applicant: a }: { applicant: ApplicantDetail }) {
  if (!a.history.length) return null;
  return (
    <ScCard className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[18px] font-bold text-sc-primary">
        <History className="h-[18px] w-[18px]" aria-hidden="true" />Lịch sử xử lý
      </h2>
      <ol className="mt-4 space-y-4 border-l-2 border-sc-line pl-5">
        {a.history.map((h) => (
          <li key={h.id} className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-sc-primary" aria-hidden="true" />
            <p className="text-[14px] font-semibold text-sc-ink">
              {h.fromStatus ? `${APPLICATION_STATUS_LABEL[h.fromStatus]} → ` : ''}{APPLICATION_STATUS_LABEL[h.toStatus]}
            </p>
            <p className="text-[12px] text-sc-muted">{fmt(h.changedAt)}</p>
            {h.note && <p className="mt-1 whitespace-pre-line rounded-lg bg-sc-page px-3 py-2 text-[13px] text-sc-ink">{h.note}</p>}
          </li>
        ))}
      </ol>
    </ScCard>
  );
}
