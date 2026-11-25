'use client';

import { useState } from 'react';
import { Users } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useInvite, useTalent } from '../api/talent-api';
import type { TalentCandidate } from '../types';

const MAX_COMPARE = 4;

function scoreTone(score: number) {
  return score >= 70 ? 'match-high' : score >= 40 ? 'match-mid' : 'match-low';
}

/** Anonymous candidates who opted in, ranked by OKF for the selected job; compare up to 4 side by side. */
export function TalentSearch({ jobId }: { jobId: string | null }) {
  const query = useTalent(jobId);
  const [picked, setPicked] = useState<string[]>([]);

  if (!jobId) return null;
  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-24" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (query.data.items.length === 0) {
    return (
      <EmptyState icon={<Users className="h-5 w-5" strokeWidth={1.5} />} title="Chưa có ứng viên phù hợp"
        description="Chỉ sinh viên đã bật “Cho phép nhà tuyển dụng tìm thấy” và có CV đã phân tích mới xuất hiện ở đây." />
    );
  }

  const items = query.data.items;
  const compared = items.filter((c) => picked.includes(c.ref));
  const toggle = (ref: string) =>
    setPicked((p) => (p.includes(ref) ? p.filter((r) => r !== ref) : p.length < MAX_COMPARE ? [...p, ref] : p));

  return (
    <div className="space-y-6">
      {compared.length >= 2 && <CompareTable candidates={compared} />}
      <ul className="space-y-3">
        {items.map((c) => (
          <CandidateCard key={c.ref} jobId={jobId} c={c} picked={picked.includes(c.ref)}
            canPick={picked.length < MAX_COMPARE} onPick={() => toggle(c.ref)} />
        ))}
      </ul>
    </div>
  );
}

function CandidateCard({ jobId, c, picked, canPick, onPick }: {
  jobId: string; c: TalentCandidate; picked: boolean; canPick: boolean; onPick: () => void;
}) {
  const toast = useToast();
  const invite = useInvite(jobId);
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-900">{c.identity ? c.identity.fullName : c.alias}</p>
          {c.identity && <p className="text-sm text-slate-600">{c.identity.email}</p>}
          <p className="text-xs text-slate-500">Độ tin cậy {Math.round(c.confidence * 100)}% · {c.okfVersion}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={scoreTone(c.score)}>{c.score}% phù hợp</Badge>
          {c.applied && <Badge tone="info">Đã ứng tuyển</Badge>}
          {c.invitation === 'PENDING' && <Badge tone="warning">Đã mời</Badge>}
          {c.invitation === 'ACCEPTED' && <Badge tone="success">Đã nhận lời</Badge>}
          {c.invitation === 'DECLINED' && <Badge>Đã từ chối</Badge>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {c.matchedSkills.map((s) => <Badge key={s} tone="success">{s}</Badge>)}
        {c.missingSkills.map((s) => <Badge key={s} tone="danger">Thiếu {s}</Badge>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!c.invitation && !c.applied && (
          <Button size="sm" loading={invite.isPending}
            onClick={() => invite.mutate({ ref: c.ref }, {
              onSuccess: () => toast('Đã gửi lời mời. Ứng viên sẽ nhận thông báo.', 'success'),
              onError: (e) => toast(e.message, 'danger'),
            })}>Mời ứng tuyển</Button>
        )}
        <Button size="sm" variant="outline" disabled={!picked && !canPick} onClick={onPick}>
          {picked ? 'Bỏ so sánh' : 'So sánh'}
        </Button>
      </div>
    </li>
  );
}

/** Rows = skills of the job, cells = how each candidate meets it (from OKF factors). */
function CompareTable({ candidates }: { candidates: TalentCandidate[] }) {
  const skills = [...new Set(candidates.flatMap((c) => c.factors.filter((f) => f.skill).map((f) => f.skill as string)))];
  const cell = (c: TalentCandidate, skill: string) => c.factors.find((f) => f.skill === skill);
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[480px] text-sm">
        <thead className="bg-slate-50 text-left">
          <tr>
            <th className="p-3">Kỹ năng</th>
            {candidates.map((c) => <th key={c.ref} className="p-3">{c.identity?.fullName ?? c.alias}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-slate-100">
            <td className="p-3 font-semibold">Điểm</td>
            {candidates.map((c) => <td key={c.ref} className="p-3">{c.score}% · tin cậy {Math.round(c.confidence * 100)}%</td>)}
          </tr>
          {skills.map((s) => (
            <tr key={s} className="border-t border-slate-100">
              <td className="p-3">{s}</td>
              {candidates.map((c) => {
                const f = cell(c, s);
                return (
                  <td key={c.ref} className={f && f.type !== 'skill_missing' ? 'p-3 text-emerald-700' : 'p-3 text-rose-700'}>
                    {f ? f.label : '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
