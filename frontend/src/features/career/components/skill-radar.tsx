'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { BookmarkPlus, CheckCircle2, ChevronDown, ChevronUp, FlaskConical, Layers, Radar as RadarIcon } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { SECTORS } from '@/config/sectors';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import { useMarkLearning, useRadar, useSkillJobs, type RadarItem } from '../api/career-api';

/**
 * Skill Opportunity Radar (MASTER PROMPT §17): how many open jobs and companies ask for each skill in the student's
 * sectors, which ones the student already has, and the next actions (see the jobs, simulate, assess, save to learn).
 * No week plan, no skill level.
 */
export function SkillRadar({ onSimulate }: { onSimulate: (skillId: number) => void }) {
  const [q, setQ] = useState<{ sector?: string; location?: string }>({});
  const [location, setLocation] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const radar = useRadar(q);

  function submit(e: FormEvent) {
    e.preventDefault();
    setQ((s) => ({ ...s, location: location.trim() || undefined }));
  }

  return (
    <div className="space-y-4">
      <ScCard className="p-4">
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <label className="text-[13px] text-sc-muted">Ngành
            <ScSelect className="mt-1 w-64" value={q.sector ?? ''} onChange={(e) => setQ((s) => ({ ...s, sector: e.target.value || undefined }))}>
              <option value="">Theo CV của tôi</option>
              {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
            </ScSelect>
          </label>
          <label className="text-[13px] text-sc-muted">Địa điểm
            <ScInput className="mt-1 w-52" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ví dụ: Đà Nẵng" />
          </label>
          <ScButton type="submit">Lọc</ScButton>
          <label className="ml-auto inline-flex items-center gap-2 text-[13px] text-sc-ink">
            <input type="checkbox" className="h-4 w-4 accent-sc-primary" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
            Chỉ kỹ năng tôi còn thiếu
          </label>
        </form>
      </ScCard>

      {radar.isPending ? <LoadingSkeleton rows={6} className="[&>div]:h-14" />
        : radar.isError ? <ErrorState message={radar.error.message} onRetry={() => radar.refetch()} />
          : radar.data.items.length === 0 ? (
            <EmptyState icon={<RadarIcon className="h-6 w-6" />} title="Chưa có tin tuyển dụng trong phạm vi này"
              description={radar.data.scope.sectors.length ? 'Thử ngành hoặc địa điểm khác.' : 'Tải CV hoặc chọn một ngành để xem nhu cầu kỹ năng.'} />
          ) : (
            <>
              <p className="text-[13px] text-sc-muted">
                {formatNumber(radar.data.scope.totalJobs)} tin đang mở của {formatNumber(radar.data.scope.companies)} doanh nghiệp
                {radar.data.scope.sectors.length ? ` · ${radar.data.scope.sectors.join(', ')}` : ' · mọi ngành'}
                {radar.data.scope.location ? ` · ${radar.data.scope.location}` : ''}. Bạn đã có {radar.data.summary.owned}/{radar.data.items.length} kỹ năng được hỏi nhiều nhất.
              </p>
              <ul className="space-y-2">
                {radar.data.items.filter((i) => !onlyMissing || !i.owned).map((i) => (
                  <RadarRow key={i.skillId} item={i} total={radar.data.scope.totalJobs} open={open === i.skillId}
                    onToggle={() => setOpen((o) => (o === i.skillId ? null : i.skillId))} onSimulate={() => onSimulate(i.skillId)} />
                ))}
              </ul>
              <p className="text-[12px] text-sc-muted">{radar.data.note} Chưa có dữ liệu lịch sử để vẽ xu hướng theo thời gian.</p>
            </>
          )}
    </div>
  );
}

function RadarRow({ item: i, total, open, onToggle, onSimulate }: { item: RadarItem; total: number; open: boolean; onToggle: () => void; onSimulate: () => void }) {
  const mark = useMarkLearning();
  const toast = useToast();
  return (
    <li>
      <ScCard className={cn('p-4', i.owned && 'border-sc-success-text/30')}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[180px] flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-sc-ink">
              {i.name}
              {i.owned && <span className="inline-flex items-center gap-1 rounded-full bg-sc-success-bg px-2 py-0.5 text-[11px] text-sc-success-text"><CheckCircle2 className="h-3 w-3" />Đã có</span>}
              {!i.owned && <span className="rounded-full bg-sc-error-bg px-2 py-0.5 text-[11px] text-sc-danger-text">Còn thiếu</span>}
              {i.foundation && <span className="inline-flex items-center gap-1 rounded-full bg-sc-info-bg px-2 py-0.5 text-[11px] text-sc-primary"><Layers className="h-3 w-3" />Kỹ năng nền tảng</span>}
              {i.learning === 'IN_PROGRESS' && <span className="rounded-full bg-sc-match-bg px-2 py-0.5 text-[11px] text-sc-match-text">Đang học</span>}
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-sc-page" aria-hidden="true">
              <div className={cn('h-full rounded-full', i.owned ? 'bg-sc-success-text' : 'bg-sc-primary')} style={{ width: `${Math.max(3, i.share)}%` }} />
            </div>
            <p className="mt-1 text-[12px] text-sc-muted">
              {formatNumber(i.jobs)}/{formatNumber(total)} tin ({i.share}%) · bắt buộc {i.required} · ưu tiên {i.preferred} · {i.companies} doanh nghiệp
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ScButton variant="outline" className="h-9 px-3" onClick={onToggle} rightIcon={open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}>Xem tin</ScButton>
            {!i.owned && <ScButton variant="outline" className="h-9 px-3" onClick={onSimulate} leftIcon={<FlaskConical className="h-4 w-4" />}>Mô phỏng</ScButton>}
            {!i.owned && i.learning !== 'IN_PROGRESS' && (
              <ScButton variant="outline" className="h-9 px-3" disabled={mark.isPending} leftIcon={<BookmarkPlus className="h-4 w-4" />}
                onClick={() => mark.mutate({ skillId: i.skillId, status: 'IN_PROGRESS' }, {
                  onSuccess: () => toast(`Đã lưu "${i.name}" vào kỹ năng đang học.`, 'success'),
                  onError: (e) => toast(e.message, 'danger'),
                })}>Lưu để học</ScButton>
            )}
            <ScButton variant="outline" className="h-9 px-3" href="/assessments">Đánh giá</ScButton>
          </div>
        </div>
        {open && <SkillJobs skillId={i.skillId} />}
      </ScCard>
    </li>
  );
}

function SkillJobs({ skillId }: { skillId: number }) {
  const jobs = useSkillJobs(skillId);
  if (jobs.isPending) return <LoadingSkeleton rows={2} className="mt-3" />;
  if (jobs.isError) return <p className="mt-3 text-[13px] text-sc-danger-text">{jobs.error.message}</p>;
  if (!jobs.data.length) return <p className="mt-3 text-[13px] text-sc-muted">Không có tin đang mở.</p>;
  return (
    <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line text-[13px] animate-fade-up">
      {jobs.data.slice(0, 8).map((j) => (
        <li key={j.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <Link href={`/jobs/${j.id}`} className="min-w-0 truncate font-medium text-sc-ink hover:text-sc-primary">{j.title}</Link>
          <span className="shrink-0 text-sc-muted">{j.companyName} · {j.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}</span>
        </li>
      ))}
    </ul>
  );
}
