'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BookmarkPlus, CheckCircle2, ChevronDown, ClipboardCheck, FlaskConical, Layers, MoreHorizontal, Radar as RadarIcon } from 'lucide-react';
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
              {/* One list in one card (Candidate redesign 2026-11-28): a row per skill instead of a card per skill. */}
              <ScCard className="overflow-hidden p-0">
                <div className="hidden grid-cols-[minmax(0,1fr)_200px_auto] gap-4 border-b border-slate-100 bg-slate-50 px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
                  <span>Kỹ năng</span><span>Nhu cầu tuyển dụng</span><span className="text-right">Hành động</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {radar.data.items.filter((i) => !onlyMissing || !i.owned).map((i) => (
                    <RadarRow key={i.skillId} item={i} total={radar.data.scope.totalJobs} open={open === i.skillId}
                      onToggle={() => setOpen((o) => (o === i.skillId ? null : i.skillId))} onSimulate={() => onSimulate(i.skillId)} />
                  ))}
                </ul>
              </ScCard>
              <p className="text-[12px] text-sc-muted">{radar.data.note} Chưa có dữ liệu lịch sử để vẽ xu hướng theo thời gian.</p>
            </>
          )}
    </div>
  );
}

function RadarRow({ item: i, total, open, onToggle, onSimulate }: { item: RadarItem; total: number; open: boolean; onToggle: () => void; onSimulate: () => void }) {
  const mark = useMarkLearning();
  const toast = useToast();
  const save = () => mark.mutate({ skillId: i.skillId, status: 'IN_PROGRESS' }, {
    onSuccess: () => toast(`Đã lưu "${i.name}" vào kỹ năng đang học.`, 'success'),
    onError: (e) => toast(e.message, 'danger'),
  });
  return (
    <li className="px-4 py-3 transition-colors duration-fast hover:bg-slate-50/60">
      <div className="grid items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_200px_auto]">
        <p className="flex min-w-0 flex-wrap items-center gap-1.5 text-[14px] font-semibold text-slate-900">
          <span className="break-words">{i.name}</span>
          {i.owned
            ? <span className="inline-flex items-center gap-1 rounded-full bg-sc-success-bg px-2 py-0.5 text-[11px] font-medium text-sc-success-text"><CheckCircle2 className="h-3 w-3" />Đã có</span>
            : <span className="rounded-full bg-sc-error-bg px-2 py-0.5 text-[11px] font-medium text-sc-danger-text">Còn thiếu</span>}
          {i.foundation && <span className="inline-flex items-center gap-1 rounded-full bg-sc-info-bg px-2 py-0.5 text-[11px] font-medium text-sc-primary"><Layers className="h-3 w-3" />Nền tảng</span>}
          {i.learning === 'IN_PROGRESS' && <span className="rounded-full bg-sc-match-bg px-2 py-0.5 text-[11px] font-medium text-sc-match-text">Đang học</span>}
        </p>
        <div title={`Bắt buộc ở ${i.required} tin, ưu tiên ở ${i.preferred} tin`}>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className={cn('h-full origin-left rounded-full transition-transform duration-smooth ease-sc-out', i.owned ? 'bg-sc-success-text' : 'bg-sc-primary')} style={{ width: `${Math.max(3, i.share)}%` }} />
          </div>
          <p className="mt-1 text-[12px] text-slate-600">
            <b className="text-slate-800">{formatNumber(i.jobs)}</b>/{formatNumber(total)} tin ({i.share}%) · {i.companies} DN
          </p>
        </div>
        <div className="flex items-center justify-end gap-1">
          {!i.owned && i.learning !== 'IN_PROGRESS' ? (
            <ScButton variant="outline" className="h-8 px-3 text-[13px]" disabled={mark.isPending} onClick={save} leftIcon={<BookmarkPlus className="h-4 w-4" />}>Lưu để học</ScButton>
          ) : (
            <button type="button" onClick={onToggle} aria-expanded={open}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-sc-primary transition-colors duration-fast hover:bg-slate-100">
              Xem tin<ChevronDown className={cn('h-4 w-4 transition-transform duration-std ease-sc-out', open && 'rotate-180')} />
            </button>
          )}
          <RowMenu>
            {!i.owned && i.learning !== 'IN_PROGRESS' && (
              <MenuItem onClick={onToggle} icon={<ChevronDown className="h-4 w-4" />}>{open ? 'Ẩn tin đang tuyển' : 'Xem tin đang tuyển'}</MenuItem>
            )}
            {!i.owned && <MenuItem onClick={onSimulate} icon={<FlaskConical className="h-4 w-4" />}>Mô phỏng điểm nếu học</MenuItem>}
            <MenuItem href="/assessments" icon={<ClipboardCheck className="h-4 w-4" />}>Làm bài đánh giá</MenuItem>
          </RowMenu>
        </div>
      </div>
      {open && <SkillJobs skillId={i.skillId} />}
    </li>
  );
}

/** "…" menu of secondary actions (click outside / Escape closes it). */
function RowMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (e.target instanceof Node && !ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Thêm hành động" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors duration-fast hover:bg-slate-100 hover:text-slate-800">
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" onClick={() => setOpen(false)}
          className="absolute right-0 top-full z-30 mt-1 w-56 origin-top-right animate-pop-in rounded-xl border border-slate-200 bg-white p-1 shadow-popover">
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({ children, icon, onClick, href }: { children: ReactNode; icon: ReactNode; onClick?: () => void; href?: string }) {
  const cls = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-slate-700 transition-colors duration-fast hover:bg-slate-100 hover:text-sc-primary';
  return href
    ? <Link href={href} role="menuitem" className={cls}>{icon}{children}</Link>
    : <button type="button" role="menuitem" onClick={onClick} className={cls}>{icon}{children}</button>;
}

function SkillJobs({ skillId }: { skillId: number }) {
  const jobs = useSkillJobs(skillId);
  if (jobs.isPending) return <LoadingSkeleton rows={2} className="mt-3" />;
  if (jobs.isError) return <p className="mt-3 text-[13px] text-sc-danger-text">{jobs.error.message}</p>;
  if (!jobs.data.length) return <p className="mt-3 text-[13px] text-sc-muted">Không có tin đang mở.</p>;
  return (
    <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 text-[13px] animate-fade-up">
      {jobs.data.slice(0, 8).map((j) => (
        <li key={j.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <Link href={`/jobs/${j.id}`} className="min-w-0 truncate font-medium text-sc-ink hover:text-sc-primary">{j.title}</Link>
          <span className="shrink-0 text-sc-muted">{j.companyName} · {j.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'}</span>
        </li>
      ))}
    </ul>
  );
}
