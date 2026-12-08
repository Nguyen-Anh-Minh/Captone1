'use client';

import Link from 'next/link';
import { Check, FlaskConical, Route, ShieldAlert } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScPanel } from '@/components/sc/page';
import { formatNumber } from '@/utils/format';
import { useMobility, type Direction } from '../api/career-api';

const GROUPS: { key: 'direct' | 'related' | 'transfer'; title: string; description: string }[] = [
  { key: 'direct', title: 'Hướng trực tiếp', description: 'Chuyên môn trong ngành chính mà bạn đã có nhiều kỹ năng nhất.' },
  { key: 'related', title: 'Hướng liên quan', description: 'Chuyên môn khác cùng ngành, dùng lại một phần kỹ năng hiện có.' },
  { key: 'transfer', title: 'Hướng chuyển đổi', description: 'Ngành khác, đến được nhờ kỹ năng dùng chung hoặc kỹ năng có thể chuyển đổi.' },
];

/** Career Mobility Map (MASTER PROMPT §16): data from the taxonomy and the skill ontology; never a promise of eligibility. */
export function MobilityMap({ onSimulate }: { onSimulate: (skillIds: number[]) => void }) {
  const m = useMobility();
  if (m.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-24" />;
  if (m.isError) return <ErrorState message={m.error.message} onRetry={() => m.refetch()} />;
  const d = m.data;
  if (d.empty) {
    return <EmptyState icon={<Route className="h-6 w-6" />} title="Hồ sơ chưa có kỹ năng" description="Tải CV hoặc thêm kỹ năng để xem các hướng nghề nghiệp."
      action={<ScButton href="/student/cv">Tải CV</ScButton>} />;
  }
  if (!d.direct.length && !d.related.length && !d.transfer.length) {
    return <EmptyState icon={<Route className="h-6 w-6" />} title="Kỹ năng của bạn chưa được gắn vào cây ngành nghề" description="Quản trị viên đang bổ sung phân loại; hãy quay lại sau." />;
  }
  return (
    <div className="space-y-5">
      {d.primaryIndustry && <p className="text-[14px] text-slate-700">Ngành chính theo kỹ năng hiện có: <strong className="text-slate-900">{d.primaryIndustry}</strong></p>}
      {GROUPS.map((g) => d[g.key].length > 0 && (
        <ScPanel key={g.key} title={g.title} description={g.description}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{d[g.key].map((x) => <DirectionCard key={x.nodeId} d={x} onSimulate={onSimulate} />)}</div>
        </ScPanel>
      ))}
      {d.note && <p className="text-[12px] text-sc-muted">{d.note}</p>}
    </div>
  );
}

function DirectionCard({ d, onSimulate }: { d: Direction; onSimulate: (skillIds: number[]) => void }) {
  const pct = d.totalSkills ? Math.round((d.haveSkills.length / d.totalSkills) * 100) : 0;
  return (
    <div className="flex flex-col rounded-xl bg-slate-50 p-4 text-[13px] ring-1 ring-slate-100 transition-shadow duration-std hover:shadow-subtle">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{d.name}</p>
          <p className="text-[12px] text-slate-500">{d.industry}{d.domain ? ` · ${d.domain}` : ''} · {formatNumber(d.openJobs)} tin đang mở</p>
        </div>
        <span className="shrink-0 text-[13px] font-semibold text-slate-700" title="Kỹ năng đã có / kỹ năng của chuyên môn">{d.haveSkills.length}/{d.totalSkills}</span>
      </div>
      {/* Share of this direction's skills the student already has (counts only, not a match score). */}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
        <div className="h-full rounded-full bg-sc-success-text transition-[width] duration-smooth ease-sc-out" style={{ width: `${pct}%` }} />
      </div>
      {d.licensedJobs > 0 && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {d.licensedJobs} tin yêu cầu giấy phép hành nghề: học kỹ năng chưa đủ để ứng tuyển.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {d.haveSkills.map((s) => (
          <span key={s} className="inline-flex items-center gap-1 rounded-md bg-sc-success-bg/70 px-2 py-0.5 text-[12px] font-medium text-sc-success-text"><Check className="h-3 w-3" aria-hidden="true" />{s}</span>
        ))}
        {d.transferableSkills.map((s) => (
          <span key={s} className="rounded-md bg-sc-match-bg px-2 py-0.5 text-[12px] font-medium text-sc-match-text" title="Có kỹ năng liên quan, chưa phải đã có">{s} · liên quan</span>
        ))}
      </div>
      {d.toLearn.length > 0 && (
        <>
          <p className="mt-3 text-[12px] font-medium text-slate-500">Cần học thêm · số tin yêu cầu</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {d.toLearn.map((s) => (
              <span key={s.skillId} title={s.jobs ? `${s.jobs} tin đang mở yêu cầu` : 'Thuộc chuyên môn này nhưng hiện chưa có tin nào yêu cầu'}
                className="rounded-md bg-white px-2 py-0.5 text-[12px] font-medium text-slate-700 ring-1 ring-slate-200">
                {s.name} <span className="text-slate-400">{s.jobs ? s.jobs : 'chưa có tin'}</span>
              </span>
            ))}
          </div>
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <Link href={`/jobs?sector=${encodeURIComponent(d.industry)}`}
          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 transition-colors duration-fast hover:border-sc-primary hover:text-sc-primary">
          Xem việc làm
        </Link>
        {d.toLearn.length > 0 && (
          <button type="button" onClick={() => onSimulate(d.toLearn.slice(0, 3).map((s) => s.skillId))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-sc-primary transition-colors duration-fast hover:bg-sc-info-bg">
            <FlaskConical className="h-4 w-4" aria-hidden="true" /> Mô phỏng nếu học
          </button>
        )}
      </div>
    </div>
  );
}
