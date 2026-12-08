'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { ChevronDown, GitCompare, Info, ShieldAlert, Sparkles, X } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { APPLICATION_STATUS_LABEL, ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import {
  groupSkills, ScEligibilityBadge, ScMatchScore, ScBonusList, ScQualificationList, ScSkillCounts, ScSkillGroups, SKILL_TONE, skillTone,
} from '@/components/sc/match-explanation';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatDate, initialOf } from '@/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import { scoreTone, toneOf } from '@/utils/tone';
import { JobSwitcher } from '@/features/employer-jobs/components/job-switcher';
import { useApplicantRanking } from '../api/applicants-api';
import type { RankedApplicant } from '../types';
import { applicantHref } from '../utils/transitions';

const MAX_COMPARE = 3;

/**
 * "AI xếp hạng ứng viên" (MASTER PROMPT HR §7.6) on GET /companies/me/jobs/:id/ranking. Shows the OKF explanation
 * (score + evidence range, coverage, eligibility, per-criterion breakdown) so HR can check it; the order is a
 * suggestion — nobody is rejected or moved automatically (BUSINESS_RULES §5).
 */
export function ApplicantRankingPage({ initialJobId }: { initialJobId?: string }) {
  const jobId = initialJobId ?? null;
  const query = useApplicantRanking(jobId);
  const [compare, setCompare] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const data = query.data;
  const all = [...(data?.items ?? []), ...(data?.insufficientData ?? [])];
  const chosen = compare.map((id) => all.find((a) => a.applicationId === id)).filter((a): a is RankedApplicant => Boolean(a));
  const toggle = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MAX_COMPARE ? c : [...c, id]));

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle
        title="AI xếp hạng ứng viên"
        description="Xếp hạng hồ sơ đã nộp theo mức độ phù hợp với yêu cầu của tin: kỹ năng phù hợp, liên quan, còn thiếu và các yêu cầu bằng cấp, giấy phép."
        actions={<JobSwitcher key={jobId ?? 'none'} jobId={jobId} />}
      />

      <div className="flex items-start gap-3 rounded-2xl border border-sc-input-line/40 bg-sc-info-bg px-4 py-3 text-[13px] text-sc-primary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>Kết quả AI chỉ hỗ trợ ra quyết định. Hệ thống <b>không tự động loại</b> hay chuyển trạng thái ứng viên; mọi quyết định do nhà tuyển dụng thực hiện trên hồ sơ.</p>
      </div>

      {!jobId ? null : query.isPending ? (
        <LoadingSkeleton rows={4} className="[&>div]:h-24" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : !data || all.length + data.unscored.length === 0 ? (
        <EmptyState icon={<Sparkles className="h-5 w-5" />} title="Chưa có hồ sơ để xếp hạng" description="Khi có ứng viên nộp vào tin này, AI sẽ xếp hạng tại đây." />
      ) : (
        <>
          {chosen.length > 0 && <CompareTray items={chosen} onRemove={toggle} />}

          <section aria-labelledby="ranked-title" className="space-y-3">
            <h2 id="ranked-title" className="text-[16px] font-bold text-sc-ink">Đã xếp hạng ({data.items.length})</h2>
            {data.items.length === 0 && <p className="text-[13px] text-sc-muted">Chưa có hồ sơ đủ dữ liệu để xếp hạng.</p>}
            {data.items.map((a, i) => (
              <RankRow key={a.applicationId} jobId={data.jobId} rank={i + 1} item={a} expanded={open === a.applicationId}
                onToggle={() => setOpen((o) => (o === a.applicationId ? null : a.applicationId))}
                comparing={compare.includes(a.applicationId)} compareFull={compare.length >= MAX_COMPARE} onCompare={() => toggle(a.applicationId)} />
            ))}
          </section>

          {data.insufficientData.length > 0 && (
            <section aria-labelledby="insufficient-title" className="space-y-3">
              <h2 id="insufficient-title" className="text-[16px] font-bold text-sc-ink">Chưa đủ dữ liệu để xếp hạng ({data.insufficientData.length})</h2>
              <p className="text-[13px] text-sc-muted">CV thiếu bằng chứng cho phần lớn tiêu chí; điểm không đáng tin nên không đưa vào thứ hạng. Hãy xem hồ sơ trực tiếp.</p>
              {data.insufficientData.map((a) => (
                <RankRow key={a.applicationId} jobId={data.jobId} item={a} expanded={open === a.applicationId}
                  onToggle={() => setOpen((o) => (o === a.applicationId ? null : a.applicationId))}
                  comparing={compare.includes(a.applicationId)} compareFull={compare.length >= MAX_COMPARE} onCompare={() => toggle(a.applicationId)} />
              ))}
            </section>
          )}

          {data.unscored.length > 0 && (
            <section aria-labelledby="unscored-title" className="space-y-2">
              <h2 id="unscored-title" className="text-[16px] font-bold text-sc-ink">AI chưa chấm được ({data.unscored.length})</h2>
              <p className="text-[13px] text-sc-muted">CV đang được đọc hoặc đọc lỗi. Ứng viên vẫn được giữ trong quy trình.</p>
              <ScCard className="divide-y divide-sc-line">
                {data.unscored.map((u) => (
                  <div key={u.applicationId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="text-[14px] font-semibold text-sc-ink">{u.fullName ?? 'Ứng viên'} <span className="font-normal text-sc-muted">· {u.email}</span></span>
                    <Link href={applicantHref({ id: u.applicationId, jobId: data.jobId })} className="text-[13px] font-semibold text-sc-primary hover:underline">Xem hồ sơ</Link>
                  </div>
                ))}
              </ScCard>
            </section>
          )}
        </>
      )}
    </ScPage>
  );
}

function RankRow({ jobId, rank, item: a, expanded, onToggle, comparing, compareFull, onCompare }: {
  jobId: string; rank?: number; item: RankedApplicant; expanded: boolean; onToggle: () => void;
  comparing: boolean; compareFull: boolean; onCompare: () => void;
}) {
  const groups = groupSkills(a.criteria);
  const insufficient = a.dataSufficiency === 'INSUFFICIENT';
  return (
    <ScCard className={cn('overflow-hidden transition-shadow', comparing && 'ring-2 ring-sc-primary/40')}>
      <div className="flex flex-wrap items-center gap-4 p-4">
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[16px] font-extrabold',
          rank ? (rank <= 3 ? 'bg-sc-primary text-white' : 'bg-sc-surface text-sc-primary') : 'bg-sc-page text-sc-muted')}>
          {rank ?? '–'}
        </span>
        <div className="flex min-w-[200px] flex-1 items-center gap-3">
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-bold', toneOf(a.fullName ?? a.applicationId))}>{initialOf(a.fullName)}</span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-sc-ink">{a.fullName ?? 'Ứng viên'}</p>
            <p className="truncate text-[12px] text-sc-muted">{a.email} · nộp {formatDate(a.appliedAt)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ScEligibilityBadge status={a.eligibilityStatus} />
          <ScBadge kind={applicationBadgeKind(a.status)} icon={null}>{APPLICATION_STATUS_LABEL[a.status]}</ScBadge>
        </div>
        <span className={cn('rounded-xl px-3 py-1.5', insufficient || a.overallScore == null ? 'bg-sc-page text-sc-muted' : scoreTone(a.overallScore).pill)}>
          <ScMatchScore compact score={a.overallScore ?? a.score} sufficiency={a.dataSufficiency} />
        </span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onCompare} disabled={!comparing && compareFull} aria-pressed={comparing}
            title={!comparing && compareFull ? `So sánh tối đa ${MAX_COMPARE} ứng viên` : 'So sánh'}
            className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold disabled:opacity-40',
              comparing ? 'bg-sc-primary text-white' : 'text-sc-primary hover:bg-sc-surface/60')}>
            <GitCompare className="h-4 w-4" /> So sánh
          </button>
          <button type="button" onClick={onToggle} aria-expanded={expanded} className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[12px] font-semibold text-sc-primary hover:bg-sc-surface/60">
            Chi tiết <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>
      </div>
      <div className="border-t border-sc-line bg-sc-page/50 px-4 py-2"><ScSkillCounts groups={groups} /></div>
      {expanded && (
        <div className="grid grid-cols-1 gap-5 border-t border-sc-line p-4 animate-fade-up lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <ScSkillGroups groups={groups} showEmpty />
          <div className="space-y-4">
            <ScQualificationList criteria={a.criteria} />
            <ScBonusList bonus={a.bonus} />
            {a.eligibilityReasons.length > 0 && (
              <ul className="space-y-1 text-[12px] text-sc-ink">
                {a.eligibilityReasons.map((r) => <li key={r} className="flex gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-muted" />{r}</li>)}
              </ul>
            )}
            <ScButton href={applicantHref({ id: a.applicationId, jobId })} variant="outline" className="h-9 w-full text-[13px]">Mở hồ sơ ứng viên</ScButton>
          </div>
        </div>
      )}
    </ScCard>
  );
}

/** "So sánh ứng viên": up to 3 side by side on the same job requirements. */
function CompareTray({ items, onRemove }: { items: RankedApplicant[]; onRemove: (id: string) => void }) {
  const skillsOf = (a: RankedApplicant) => a.criteria.find((c) => c.criterion === 'skills')?.items ?? [];
  const skills = [...new Set(items.flatMap((a) => skillsOf(a).map((i) => i.skill ?? i.name ?? '')))].filter(Boolean);
  return (
    <ScCard className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-sc-line px-4 py-3">
        <GitCompare className="h-4 w-4 text-sc-primary" />
        <h2 className="text-[15px] font-bold text-sc-primary">So sánh ứng viên ({items.length}/{MAX_COMPARE})</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead>
            <tr className="bg-sc-page">
              <th className="w-[180px] px-4 py-2.5 text-[12px] font-semibold text-sc-muted">Tiêu chí</th>
              {items.map((a) => (
                <th key={a.applicationId} className="px-3 py-2.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-sc-ink">{a.fullName ?? 'Ứng viên'}</span>
                    <button type="button" aria-label={`Bỏ ${a.fullName ?? 'ứng viên'} khỏi so sánh`} onClick={() => onRemove(a.applicationId)} className="rounded p-1 text-sc-muted hover:bg-white">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row label="Mức độ phù hợp" cells={items.map((a) => <ScMatchScore key={a.applicationId} compact score={a.overallScore ?? a.score} sufficiency={a.dataSufficiency} />)} />
            <Row label="Yêu cầu bắt buộc" cells={items.map((a) => <ScEligibilityBadge key={a.applicationId} status={a.eligibilityStatus} />)} />
            <Row label="Tổng kỹ năng" cells={items.map((a) => <ScSkillCounts key={a.applicationId} groups={groupSkills(a.criteria)} />)} />
            {skills.map((s) => (
              <Row key={s} label={s} cells={items.map((a) => {
                const i = skillsOf(a).find((x) => (x.skill ?? x.name) === s);
                if (!i) return '—';
                const t = SKILL_TONE[skillTone(i)];
                return <span className={cn('rounded-full border px-2 py-0.5 text-[12px] font-medium', t.pill)}>{t.title.replace('Kỹ năng ', '').replace(' trong hồ sơ', '')}</span>;
              })} />
            ))}
          </tbody>
        </table>
      </div>
    </ScCard>
  );
}

function Row({ label, cells }: { label: string; cells: ReactNode[] }) {
  return (
    <tr className="border-t border-sc-line align-top">
      <th scope="row" className="px-4 py-2.5 text-[12px] font-semibold text-sc-muted">{label}</th>
      {cells.map((c, i) => <td key={i} className="px-3 py-2.5 text-sc-ink">{c}</td>)}
    </tr>
  );
}
