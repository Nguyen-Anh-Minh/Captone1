'use client';

import Link from 'next/link';
import { FlaskConical, Route, ShieldAlert } from 'lucide-react';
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
      {d.primaryIndustry && <p className="text-[14px] text-sc-ink">Ngành chính theo kỹ năng hiện có: <strong className="text-sc-primary">{d.primaryIndustry}</strong></p>}
      {GROUPS.map((g) => d[g.key].length > 0 && (
        <ScPanel key={g.key} title={g.title} description={g.description}>
          <div className="grid gap-3 md:grid-cols-2">{d[g.key].map((x) => <DirectionCard key={x.nodeId} d={x} onSimulate={onSimulate} />)}</div>
        </ScPanel>
      ))}
      {d.note && <p className="text-[12px] text-sc-muted">{d.note}</p>}
    </div>
  );
}

function DirectionCard({ d, onSimulate }: { d: Direction; onSimulate: (skillIds: number[]) => void }) {
  return (
    <div className="rounded-xl border border-sc-line p-4 text-[13px]">
      <p className="font-semibold text-sc-ink">{d.name}</p>
      <p className="text-[12px] text-sc-muted">{d.industry}{d.domain ? ` · ${d.domain}` : ''} · {formatNumber(d.openJobs)} tin đang mở</p>
      {d.licensedJobs > 0 && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-sc-error-bg px-2.5 py-1.5 text-[12px] text-sc-danger-text">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {d.licensedJobs} tin yêu cầu giấy phép hành nghề: học kỹ năng chưa đủ để ứng tuyển.
        </p>
      )}
      <p className="mt-3 text-[12px] font-semibold text-sc-muted">Bạn đã có ({d.haveSkills.length}/{d.totalSkills})</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {d.haveSkills.length ? d.haveSkills.map((s) => <span key={s} className="rounded-full bg-sc-success-bg px-2 py-0.5 text-[12px] font-semibold text-sc-success-text">{s}</span>) : <span className="text-sc-muted">—</span>}
        {d.transferableSkills.map((s) => <span key={s} className="rounded-full bg-sc-match-bg px-2 py-0.5 text-[12px] font-semibold text-sc-match-text" title="Có kỹ năng liên quan, chưa phải đã có">{s} (liên quan)</span>)}
      </div>
      {d.toLearn.length > 0 && (
        <>
          <p className="mt-3 text-[12px] font-semibold text-sc-muted">Cần học thêm (theo số tin yêu cầu)</p>
          <div className="mt-1 flex flex-wrap gap-1.5">{d.toLearn.map((s) => <span key={s.skillId} title={s.jobs ? `${s.jobs} tin đang mở yêu cầu` : 'Thuộc chuyên môn này nhưng hiện chưa có tin nào yêu cầu'} className={s.jobs ? 'rounded-full bg-sc-error-bg px-2 py-0.5 text-[12px] font-semibold text-sc-danger-text' : 'rounded-full border border-sc-line px-2 py-0.5 text-[12px] text-sc-muted'}>{s.name}{s.jobs ? ` · ${s.jobs}` : ' · chưa có tin'}</span>)}</div>
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <Link href={`/jobs?sector=${encodeURIComponent(d.industry)}`} className="font-semibold text-sc-primary hover:underline">Xem việc làm</Link>
        {d.toLearn.length > 0 && (
          <button type="button" onClick={() => onSimulate(d.toLearn.slice(0, 3).map((s) => s.skillId))} className="inline-flex items-center gap-1 font-semibold text-sc-primary hover:underline">
            <FlaskConical className="h-3.5 w-3.5" /> Mô phỏng
          </button>
        )}
      </div>
    </div>
  );
}
