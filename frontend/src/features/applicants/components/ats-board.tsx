'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState, type DragEvent } from 'react';
import { CalendarClock, Columns3, GripVertical, Inbox, List, Search, Sparkles } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { APPLICATION_STATUS_LABEL, ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { formatDate, initialOf } from '@/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import { scoreTone, toneOf } from '@/utils/tone';
import { useMyJobs } from '@/features/employer-jobs/api/employer-jobs-api';
import { useChangeApplicantStatus, useHrApplications } from '../api/applicants-api';
import type { HrApplication, HrTargetStatus } from '../types';
import { ACTION_LABEL, ACTION_TOAST, applicantHref } from '../utils/transitions';

type Stage = HrApplication['status'];

/**
 * ATS stages = the Core status machine (BUSINESS_RULES §5): no stage is invented in the UI. A card can only be
 * dropped where `allowedTransitions` allows; the AI score never moves or rejects anyone by itself.
 */
const STAGES: { status: Stage; label: string; hint: string; accent: string }[] = [
  { status: 'SUBMITTED', label: 'Hồ sơ mới', hint: 'Đã nộp, chưa xem', accent: 'bg-sc-primary' },
  { status: 'UNDER_REVIEW', label: 'Đang sàng lọc', hint: 'Đang xem xét', accent: 'bg-[#4A6FCB]' },
  { status: 'INTERVIEW', label: 'Phỏng vấn', hint: 'Mời / đã phỏng vấn', accent: 'bg-[#C9A227]' },
  { status: 'ACCEPTED', label: 'Đã tuyển', hint: 'Nhận ứng viên', accent: 'bg-sc-success-text' },
  { status: 'REJECTED', label: 'Từ chối', hint: 'Không phù hợp', accent: 'bg-sc-danger-text' },
];

export function AtsBoard({ initialJobId, initialStatus }: { initialJobId?: string; initialStatus?: Stage }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const jobs = useMyJobs();
  const change = useChangeApplicantStatus();
  const [view, setView] = useState<'board' | 'table'>('board');
  const [jobId, setJobId] = useState(initialJobId ?? '');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<Stage | ''>(initialStatus ?? '');
  const [sort, setSort] = useState<'matchScore' | 'appliedAt'>('matchScore');
  const [dragging, setDragging] = useState<HrApplication | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);
  const [pending, setPending] = useState<{ app: HrApplication; to: HrTargetStatus } | null>(null);
  const [note, setNote] = useState('');

  const query = useHrApplications({ jobId: jobId || undefined, q: q.trim() || undefined, sort, size: 200 });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const visible = statusFilter ? items.filter((a) => a.status === statusFilter) : items;

  function pickJob(id: string) {
    setJobId(id);
    router.replace(id ? `${pathname}?jobId=${id}` : pathname);
  }

  function request(app: HrApplication, to: HrTargetStatus) {
    if (!app.allowedTransitions.includes(to)) {
      toast(`Không thể chuyển từ "${APPLICATION_STATUS_LABEL[app.status]}" sang "${APPLICATION_STATUS_LABEL[to]}".`, 'danger');
      return;
    }
    setNote('');
    setPending({ app, to });
  }

  function confirm() {
    if (!pending) return;
    change.mutate({ id: pending.app.id, toStatus: pending.to, note: note.trim() || undefined }, {
      onSuccess: () => {
        toast(ACTION_TOAST[pending.to], 'success');
        if (pending.to === 'INTERVIEW') toast('Mở hồ sơ ứng viên để đặt lịch phỏng vấn.', 'info');
        setPending(null);
      },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  function onDrop(e: DragEvent, stage: Stage) {
    e.preventDefault();
    setOverStage(null);
    if (dragging && dragging.status !== stage) request(dragging, stage as HrTargetStatus);
    setDragging(null);
  }

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle
        title="Quản lý ứng viên (ATS)"
        description="Kéo thả hồ sơ giữa các giai đoạn theo quy trình tuyển dụng. Chỉ những bước được phép mới nhận thả; điểm AI chỉ để tham khảo."
        actions={(
          <div role="group" aria-label="Chế độ xem" className="flex rounded-[10px] border border-sc-line bg-white p-1">
            {([['board', 'Kanban', Columns3], ['table', 'Bảng', List]] as const).map(([v, label, Icon]) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold',
                  view === v ? 'bg-sc-primary text-white' : 'text-sc-primary hover:bg-sc-surface/60')}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        )}
      />

      <ScCard className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_200px_200px]">
          <label className="relative block">
            <span className="sr-only">Tìm ứng viên</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <ScInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, email hoặc vị trí" className="pl-9" />
          </label>
          <ScSelect aria-label="Chọn tin tuyển dụng" value={jobId} onChange={(e) => pickJob(e.target.value)}>
            <option value="">Tất cả tin tuyển dụng</option>
            {(jobs.data ?? []).map((j) => <option key={j.id} value={j.id}>{j.title}{j.applicationCount ? ` (${j.applicationCount})` : ''}</option>)}
          </ScSelect>
          <ScSelect aria-label="Lọc giai đoạn" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as Stage | '')}>
            <option value="">Mọi giai đoạn</option>
            {STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
          </ScSelect>
          <ScSelect aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="matchScore">Điểm AI cao nhất</option>
            <option value="appliedAt">Nộp gần nhất</option>
          </ScSelect>
        </div>
      </ScCard>

      {query.isPending ? (
        <LoadingSkeleton rows={4} className="[&>div]:h-28" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={<Inbox className="h-5 w-5" />} title="Chưa có ứng viên" description="Hồ sơ ứng tuyển vào tin của công ty sẽ hiện ở đây." />
      ) : view === 'board' ? (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {STAGES.filter((s) => !statusFilter || s.status === statusFilter).map((stage) => {
            const cards = visible.filter((a) => a.status === stage.status);
            const canDrop = dragging ? dragging.allowedTransitions.includes(stage.status as HrTargetStatus) : false;
            return (
              <section
                key={stage.status}
                aria-label={stage.label}
                onDragOver={(e) => { if (canDrop) { e.preventDefault(); setOverStage(stage.status); } }}
                onDragLeave={() => setOverStage((s) => (s === stage.status ? null : s))}
                onDrop={(e) => onDrop(e, stage.status)}
                className={cn('flex w-[290px] shrink-0 flex-col rounded-2xl border bg-white/70 transition-colors',
                  dragging && canDrop ? 'border-sc-primary/60 bg-sc-info-bg/60' : 'border-sc-line',
                  overStage === stage.status && 'ring-2 ring-sc-primary/40',
                  dragging && !canDrop && dragging.status !== stage.status && 'opacity-60')}
              >
                <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', stage.accent)} />
                    <h2 className="text-[14px] font-bold text-sc-ink">{stage.label}</h2>
                    <span className="rounded-full bg-sc-page px-2 py-px text-[12px] font-semibold text-sc-muted">{cards.length}</span>
                  </div>
                  <span className="text-[11px] text-sc-muted">{stage.hint}</span>
                </header>
                <ul className="flex min-h-[120px] flex-1 flex-col gap-2.5 px-3 pb-3">
                  {cards.map((a) => (
                    <CandidateCard key={a.id} app={a} onMove={request}
                      onDragStart={() => setDragging(a)} onDragEnd={() => { setDragging(null); setOverStage(null); }} />
                  ))}
                  {cards.length === 0 && <li className="rounded-xl border border-dashed border-sc-line p-4 text-center text-[12px] text-sc-muted">Không có hồ sơ</li>}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ApplicantsTable items={visible} onMove={request} />
      )}

      {query.data && query.data.total > items.length && (
        <p className="text-center text-[12px] text-sc-muted">Đang hiện {items.length}/{query.data.total} hồ sơ. Chọn một tin hoặc tìm kiếm để thu hẹp.</p>
      )}

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending ? `${ACTION_LABEL[pending.to]}: ${pending.app.fullName ?? 'ứng viên'}` : ''}
        description={pending ? `${APPLICATION_STATUS_LABEL[pending.app.status]} → ${APPLICATION_STATUS_LABEL[pending.to]} · ${pending.app.jobTitle}` : undefined}
        footer={(
          <>
            <ScButton variant="outline" className="h-9 px-4" onClick={() => setPending(null)} disabled={change.isPending}>Huỷ</ScButton>
            <ScButton variant={pending?.to === 'REJECTED' ? 'danger' : 'primary'} className="h-9 px-4" onClick={confirm} disabled={change.isPending}>
              {change.isPending ? 'Đang lưu…' : 'Xác nhận'}
            </ScButton>
          </>
        )}
      >
        <label className="block text-[13px] font-semibold text-sc-ink" htmlFor="ats-note">Ghi chú (lưu vào lịch sử hồ sơ)</label>
        <ScTextarea id="ats-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5"
          placeholder={pending?.to === 'REJECTED' ? 'Lý do (không gửi cho ứng viên)' : 'Không bắt buộc'} />
        {pending?.to === 'REJECTED' && <p className="mt-2 text-[12px] text-sc-muted">Từ chối là trạng thái cuối: lịch phỏng vấn đang chờ của hồ sơ sẽ bị huỷ.</p>}
      </Dialog>
    </ScPage>
  );
}

function CandidateCard({ app, onMove, onDragStart, onDragEnd }: {
  app: HrApplication; onMove: (a: HrApplication, to: HrTargetStatus) => void; onDragStart: () => void; onDragEnd: () => void;
}) {
  const draggable = app.allowedTransitions.length > 0;
  return (
    <li
      draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', app.id); onDragStart(); }}
      onDragEnd={onDragEnd}
      className={cn('group rounded-xl border border-sc-line bg-white p-3 shadow-[0_1px_3px_rgba(21,49,120,0.06)] transition-all hover:border-sc-input-line hover:shadow-[0_6px_18px_rgba(21,49,120,0.12)]',
        draggable && 'cursor-grab active:cursor-grabbing')}
    >
      <div className="flex items-start gap-2.5">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold', toneOf(app.fullName ?? app.id))}>
          {initialOf(app.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={applicantHref(app)} className="block truncate text-[14px] font-semibold text-sc-ink hover:text-sc-primary">
            {app.fullName ?? 'Ứng viên'}
          </Link>
          <p className="truncate text-[12px] text-sc-muted">{app.jobTitle}</p>
        </div>
        {draggable && <GripVertical className="h-4 w-4 shrink-0 text-sc-line group-hover:text-sc-muted" aria-hidden="true" />}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <Score score={app.matchScore} />
        <span className="text-[11px] text-sc-muted">Nộp {formatDate(app.appliedAt)}</span>
      </div>
      {app.allowedTransitions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-sc-line pt-2.5">
          {app.allowedTransitions.map((t) => (
            <button key={t} type="button" onClick={() => onMove(app, t)}
              className={cn('rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors',
                t === 'REJECTED' ? 'text-sc-danger-text hover:bg-rose-50' : 'text-sc-primary hover:bg-sc-surface/60')}>
              {ACTION_LABEL[t]}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function Score({ score }: { score: number | null }) {
  if (score == null) return <span className="text-[11px] text-sc-muted">Chưa có điểm AI</span>;
  return (
    <span title="Điểm phù hợp do AI gợi ý, chỉ để tham khảo" className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold', scoreTone(score).pill)}>
      <Sparkles className="h-3 w-3" /> {score}%
    </span>
  );
}

function ApplicantsTable({ items, onMove }: { items: HrApplication[]; onMove: (a: HrApplication, to: HrTargetStatus) => void }) {
  return (
    <ScCard className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="bg-sc-page text-[12px] uppercase tracking-wide text-sc-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Ứng viên</th>
              <th className="px-3 py-3 font-semibold">Vị trí ứng tuyển</th>
              <th className="px-3 py-3 font-semibold">Điểm AI</th>
              <th className="px-3 py-3 font-semibold">Giai đoạn</th>
              <th className="px-3 py-3 font-semibold">Ngày nộp</th>
              <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className="border-t border-sc-line hover:bg-sc-page/60">
                <td className="px-4 py-3">
                  <Link href={applicantHref(a)} className="flex items-center gap-2.5 hover:text-sc-primary">
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold', toneOf(a.fullName ?? a.id))}>{initialOf(a.fullName)}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-sc-ink">{a.fullName ?? 'Ứng viên'}</span>
                      <span className="block truncate text-[12px] text-sc-muted">{a.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="max-w-[220px] truncate px-3 py-3">{a.jobTitle}</td>
                <td className="px-3 py-3"><Score score={a.matchScore} /></td>
                <td className="px-3 py-3"><ScBadge kind={applicationBadgeKind(a.status)} icon={null}>{APPLICATION_STATUS_LABEL[a.status]}</ScBadge></td>
                <td className="whitespace-nowrap px-3 py-3">{formatDate(a.appliedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {a.allowedTransitions.map((t) => (
                      <button key={t} type="button" onClick={() => onMove(a, t)}
                        className={cn('rounded-lg px-2 py-1 text-[12px] font-semibold',
                          t === 'REJECTED' ? 'text-sc-danger-text hover:bg-rose-50' : 'text-sc-primary hover:bg-sc-surface/60')}>
                        {ACTION_LABEL[t]}
                      </button>
                    ))}
                    {a.status === 'INTERVIEW' && (
                      <Link href={applicantHref(a)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-sc-primary hover:bg-sc-surface/60">
                        <CalendarClock className="h-3.5 w-3.5" /> Lịch
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScCard>
  );
}
