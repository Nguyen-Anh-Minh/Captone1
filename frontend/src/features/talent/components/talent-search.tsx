'use client';

import { useState, type FormEvent } from 'react';
import { GitCompare, Search, Users } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScInput } from '@/components/sc/field';
import {
  groupSkills, ScEligibilityBadge, ScMatchScore, ScBonusList, ScQualificationList, ScSkillGroups, SKILL_TONE, skillTone,
} from '@/components/sc/match-explanation';
import { cn } from '@/utils/cn';
import { scoreTone } from '@/utils/tone';
import { useInvite, useTalent, useTalentKeywordSearch } from '../api/talent-api';
import type { KeywordGroup, KeywordHit, TalentCandidate } from '../types';

const MAX_COMPARE = 3;

/** Anonymous opted-in candidates for the selected job, ranked by how well their CV meets the job (decision support). */
export function TalentSearch({ jobId }: { jobId: string | null }) {
  const query = useTalent(jobId);
  const [picked, setPicked] = useState<string[]>([]);

  if (!jobId) return null;
  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-24" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  const items = query.data.items;
  const unranked = query.data.insufficientData ?? [];
  if (items.length === 0 && unranked.length === 0) {
    return (
      <EmptyState icon={<Users className="h-5 w-5" strokeWidth={1.5} />} title="Chưa có ứng viên phù hợp"
        description="Chỉ sinh viên đã bật “Cho phép nhà tuyển dụng tìm thấy” và có CV đã phân tích mới xuất hiện ở đây." />
    );
  }
  const all = [...items, ...unranked];
  const compared = all.filter((c) => picked.includes(c.ref));
  const toggle = (ref: string) => setPicked((p) => (p.includes(ref) ? p.filter((r) => r !== ref) : p.length < MAX_COMPARE ? [...p, ref] : p));
  const card = (c: TalentCandidate) => (
    <CandidateCard key={c.ref} jobId={jobId} c={c} picked={picked.includes(c.ref)} canPick={picked.length < MAX_COMPARE} onPick={() => toggle(c.ref)} />
  );
  return (
    <div className="space-y-6">
      <p className="text-[12px] text-sc-muted">Xếp theo mức độ phù hợp với yêu cầu thật của tin này — cùng kết quả ứng viên nhìn thấy. AI chỉ hỗ trợ, không tự loại ứng viên.</p>
      {compared.length >= 2 && <CompareTable candidates={compared} />}
      {items.length > 0 && <ul className="space-y-3">{items.map(card)}</ul>}
      {unranked.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[15px] font-bold text-sc-ink">Chưa đủ dữ liệu để đánh giá ({unranked.length})</h3>
          <p className="text-[12px] text-sc-muted">CV chưa cho đủ thông tin. Ứng viên không bị xếp cuối hay bị loại; hãy xem trực tiếp hồ sơ.</p>
          <ul className="space-y-3">{unranked.map(card)}</ul>
        </section>
      )}
    </div>
  );
}

function CandidateCard({ jobId, c, picked, canPick, onPick }: { jobId: string; c: TalentCandidate; picked: boolean; canPick: boolean; onPick: () => void }) {
  const toast = useToast();
  const invite = useInvite(jobId);
  const groups = groupSkills(c.criteria);
  const insufficient = c.dataSufficiency === 'INSUFFICIENT';
  return (
    <li className="rounded-2xl border border-sc-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-sc-ink">{c.identity ? c.identity.fullName : c.alias}</p>
          {c.identity && <p className="text-[13px] text-sc-muted">{c.identity.email}</p>}
          <ScEligibilityBadge status={c.eligibilityStatus} className="mt-1.5" />
          {c.eligibilityReasons.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-[12px] text-sc-ink">{c.eligibilityReasons.map((r) => <li key={r}>{r}</li>)}</ul>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-3 py-1', insufficient ? 'bg-sc-page text-sc-muted' : scoreTone(c.score).pill)}>
            <ScMatchScore compact score={c.overallScore ?? c.score} sufficiency={c.dataSufficiency} />
          </span>
          {c.applied && <Tag className="bg-sc-info-bg text-sc-primary">Đã ứng tuyển</Tag>}
          {c.invitation === 'PENDING' && <Tag className="bg-sc-match-bg text-sc-match-text">Đã mời</Tag>}
          {c.invitation === 'ACCEPTED' && <Tag className="bg-sc-success-bg text-sc-success-text">Đã nhận lời</Tag>}
          {c.invitation === 'DECLINED' && <Tag className="bg-sc-page text-sc-muted">Đã từ chối</Tag>}
        </div>
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ScSkillGroups groups={groups} />
        <ScQualificationList criteria={c.criteria} />
        <ScBonusList bonus={c.bonus} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!c.invitation && !c.applied && (
          <ScButton className="h-9 px-3 text-[13px]" disabled={invite.isPending}
            onClick={() => invite.mutate({ ref: c.ref }, {
              onSuccess: () => toast('Đã gửi lời mời. Ứng viên sẽ nhận thông báo.', 'success'),
              onError: (e) => toast(e.message, 'danger'),
            })}>Mời ứng tuyển</ScButton>
        )}
        <ScButton variant="outline" className="h-9 px-3 text-[13px]" disabled={!picked && !canPick} onClick={onPick} leftIcon={<GitCompare className="h-4 w-4" />}>
          {picked ? 'Bỏ so sánh' : 'So sánh'}
        </ScButton>
      </div>
    </li>
  );
}

const Tag = ({ className, children }: { className: string; children: string }) => (
  <span className={cn('rounded-full px-2.5 py-1 text-[12px] font-semibold', className)}>{children}</span>
);

/** Same job, same requirements, side by side: score, mandatory requirements, then each skill's colour group. */
function CompareTable({ candidates }: { candidates: TalentCandidate[] }) {
  const skillsOf = (c: TalentCandidate) => c.criteria.find((x) => x.criterion === 'skills')?.items ?? [];
  const skills = [...new Set(candidates.flatMap((c) => skillsOf(c).map((i) => i.skill ?? i.name ?? '')))].filter(Boolean);
  const head = (c: TalentCandidate) => c.identity?.fullName ?? c.alias;
  return (
    <div className="overflow-x-auto rounded-2xl border border-sc-line bg-white">
      <table className="w-full min-w-[520px] text-[13px]">
        <thead className="bg-sc-page text-left text-[12px] text-sc-muted">
          <tr><th className="p-3">So sánh</th>{candidates.map((c) => <th key={c.ref} className="p-3 text-sc-ink">{head(c)}</th>)}</tr>
        </thead>
        <tbody>
          <tr className="border-t border-sc-line">
            <td className="p-3 font-semibold">Mức độ phù hợp</td>
            {candidates.map((c) => <td key={c.ref} className="p-3"><ScMatchScore compact score={c.overallScore ?? c.score} sufficiency={c.dataSufficiency} /></td>)}
          </tr>
          <tr className="border-t border-sc-line">
            <td className="p-3 font-semibold">Yêu cầu bắt buộc</td>
            {candidates.map((c) => <td key={c.ref} className="p-3"><ScEligibilityBadge status={c.eligibilityStatus} /></td>)}
          </tr>
          {skills.map((s) => (
            <tr key={s} className="border-t border-sc-line">
              <td className="p-3">{s}</td>
              {candidates.map((c) => {
                const i = skillsOf(c).find((x) => (x.skill ?? x.name) === s);
                if (!i) return <td key={c.ref} className="p-3 text-sc-muted">—</td>;
                const t = SKILL_TONE[skillTone(i)];
                return <td key={c.ref} className="p-3"><span className={cn('rounded-full border px-2 py-0.5 text-[12px] font-medium', t.pill)}>{t.title.replace('Kỹ năng ', '').replace(' trong hồ sơ', '')}</span></td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const GROUP_INFO: Record<KeywordGroup, { title: string; hint: string; dot: string }> = {
  DIRECT: { title: 'Phù hợp trực tiếp', hint: 'Có kỹ năng hoặc chuyên môn đúng với từ khóa', dot: SKILL_TONE.MATCHED.dot },
  RELATED: { title: 'Có chuyên môn liên quan', hint: 'Cùng lĩnh vực / chuyên môn gần', dot: SKILL_TONE.RELATED.dot },
  TRANSFERABLE: { title: 'Có nền tảng chuyển đổi', hint: 'Kỹ năng có thể chuyển sang, cần học thêm', dot: 'bg-sc-primary' },
  INSUFFICIENT: { title: 'Chưa đủ dữ liệu để đánh giá', hint: 'CV chưa được phân tích xong', dot: 'bg-sc-muted' },
};

/**
 * HR keyword search across every industry (MASTER PROMPT ADDENDUM §10): a profession, specialization, skill or tool,
 * in Vietnamese with or without accents, or English. Results are search groups, not a verdict on any job.
 */
export function TalentKeywordSearch() {
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const query = useTalentKeywordSearch(term);
  const submit = (e: FormEvent) => { e.preventDefault(); setTerm(input.trim()); };
  const data = query.data;
  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Từ khóa tìm ứng viên</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
          <ScInput value={input} onChange={(e) => setInput(e.target.value)} maxLength={120} className="pl-9"
            placeholder="VD: Lập trình di động, Kế toán, Digital Marketing, Chăm sóc sức khỏe, AutoCAD…" />
        </label>
        <ScButton type="submit" disabled={input.trim().length < 2}>Tìm ứng viên</ScButton>
      </form>
      {!term ? (
        <p className="text-[13px] text-sc-muted">Tìm theo ngành, chuyên môn, chức danh, kỹ năng hoặc công cụ. Hệ thống hiểu tiếng Việt có dấu, không dấu và tiếng Anh.</p>
      ) : query.isPending ? (
        <LoadingSkeleton rows={3} className="[&>div]:h-16" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : data && !data.recognised ? (
        <EmptyState icon={<Search className="h-5 w-5" />} title={`Chưa nhận diện được "${data.query}"`}
          description="Từ khóa chưa có trong kho tri thức nghề nghiệp. Đã gửi đề xuất để Admin bổ sung; hãy thử tên kỹ năng hoặc chuyên môn khác." />
      ) : data ? (
        <>
          <div className="rounded-2xl bg-sc-page p-3 text-[13px] text-sc-ink">
            Hiểu từ khóa là:{' '}
            {[...data.resolved.nodes.map((n) => `${n.name} (${n.industry})`), ...data.resolved.skills].join(' · ')}
            <span className="text-sc-muted"> — tìm trong {data.poolSize} ứng viên cho phép được tìm thấy.</span>
          </div>
          {(['DIRECT', 'RELATED', 'TRANSFERABLE', 'INSUFFICIENT'] as KeywordGroup[]).map((g) => <KeywordGroupList key={g} group={g} hits={data.groups[g] ?? []} />)}
          <p className="text-[12px] text-sc-muted">Kết quả tìm kiếm theo chuyên môn chưa phải kết luận ứng viên đáp ứng một tin cụ thể: chọn tin tuyển dụng để xếp hạng theo yêu cầu thật của tin.</p>
        </>
      ) : null}
    </div>
  );
}

function KeywordGroupList({ group, hits }: { group: KeywordGroup; hits: KeywordHit[] }) {
  const info = GROUP_INFO[group];
  return (
    <section>
      <h3 className="flex items-center gap-2 text-[15px] font-bold text-sc-ink">
        <span className={cn('h-2.5 w-2.5 rounded-full', info.dot)} aria-hidden="true" />{info.title} ({hits.length})
      </h3>
      <p className="text-[12px] text-sc-muted">{info.hint}</p>
      {hits.length > 0 && (
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {hits.map((h) => (
            <li key={h.ref} className="rounded-xl border border-sc-line bg-white p-3">
              <p className="text-[14px] font-semibold text-sc-ink">{h.alias}</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {h.matched.map((s) => <span key={s} className={cn('rounded-full border px-2 py-0.5 text-[11px]', SKILL_TONE.MATCHED.pill)}>{s}</span>)}
                {h.related.map((s) => <span key={s} className={cn('rounded-full border px-2 py-0.5 text-[11px]', SKILL_TONE.RELATED.pill)}>{s}</span>)}
                {h.transferable.map((s) => <span key={s} className="rounded-full border border-sc-primary/30 bg-sc-info-bg px-2 py-0.5 text-[11px] text-sc-primary">{s}</span>)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
