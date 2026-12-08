'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowDownUp, Briefcase, Copy, Eye, FilePlus2, Pencil, Search, Users, XCircle } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { statusLabel } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, type ScBadgeKind } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';
import { lastDayOf } from '../utils/job-form';
import { useCloseJob, useMyJobs } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, type EmployerJob, type JobStatus } from '../types';

const STATUS_KIND: Record<JobStatus, ScBadgeKind> = { DRAFT: 'neutral', PENDING: 'info', PUBLISHED: 'success', REJECTED: 'error', CLOSED: 'neutral' };
const STATUS_FILTERS: { value: JobStatus | ''; label: string }[] = [
  { value: '', label: 'Tất cả trạng thái' }, { value: 'PUBLISHED', label: 'Đang tuyển' }, { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'REJECTED', label: 'Bị từ chối' }, { value: 'CLOSED', label: 'Đã đóng' },
];
type SortKey = 'newest' | 'applications' | 'goodFit' | 'deadline' | 'title';
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' }, { value: 'applications', label: 'Nhiều ứng viên nhất' },
  { value: 'goodFit', label: 'Nhiều ứng viên phù hợp' }, { value: 'deadline', label: 'Sắp hết hạn' }, { value: 'title', label: 'Tên A–Z' },
];
const PAGE_SIZE = 10;

const time = (v: string | null | undefined) => (v ? new Date(v).getTime() : Number.POSITIVE_INFINITY);

/** "Quản lý tin tuyển dụng" (MASTER PROMPT HR §7.3): data table with search, filter, sort, paging and row actions. */
export function EmployerJobsPage() {
  const toast = useToast();
  const query = useMyJobs();
  const close = useCloseJob();
  const [closing, setClosing] = useState<EmployerJob | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<JobStatus | ''>('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = (query.data ?? []).filter((j) =>
      (!status || j.status === status) && (!needle || `${j.title} ${j.field} ${j.location}`.toLowerCase().includes(needle)));
    const by: Record<SortKey, (a: EmployerJob, b: EmployerJob) => number> = {
      newest: (a, b) => time(b.createdAt) - time(a.createdAt),
      applications: (a, b) => (b.applicationCount ?? 0) - (a.applicationCount ?? 0),
      goodFit: (a, b) => (b.goodFitCount ?? 0) - (a.goodFitCount ?? 0),
      deadline: (a, b) => time(a.expiresAt) - time(b.expiresAt),
      title: (a, b) => a.title.localeCompare(b.title, 'vi'),
    };
    return [...list].sort(by[sort]);
  }, [query.data, q, status, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  function confirmClose() {
    if (!closing) return;
    close.mutate(closing.id, {
      onSuccess: () => { toast('Đã đóng tin tuyển dụng.', 'success'); setClosing(null); },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <ScPage className="space-y-5">
      <ScPageTitle
        title="Quản lý tin tuyển dụng"
        description="Theo dõi số ứng viên, ứng viên phù hợp và hạn tuyển của từng tin. Tin mới được Admin duyệt trước khi hiển thị."
        actions={<ScButton href="/employer/jobs/new" leftIcon={<FilePlus2 className="h-4 w-4" />}>Tạo tin tuyển dụng</ScButton>}
      />

      <ScCard className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_200px_220px]">
          <label className="relative block">
            <span className="sr-only">Tìm tin</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <ScInput value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm theo tên công việc, ngành, địa điểm" className="pl-9" />
          </label>
          <ScSelect aria-label="Lọc trạng thái" value={status} onChange={(e) => { setStatus(e.target.value as JobStatus | ''); setPage(1); }}>
            {STATUS_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </ScSelect>
          <label className="relative block">
            <span className="sr-only">Sắp xếp</span>
            <ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <ScSelect value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="pl-9">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </ScSelect>
          </label>
        </div>
      </ScCard>

      {query.isPending ? (
        <LoadingSkeleton rows={5} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-5 w-5" />} title="Chưa có tin tuyển dụng" description="Tạo tin đầu tiên để bắt đầu nhận hồ sơ."
          action={<ScButton href="/employer/jobs/new">Tạo tin tuyển dụng</ScButton>} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Search className="h-5 w-5" />} title="Không có tin khớp bộ lọc" description="Thử bỏ bớt điều kiện tìm kiếm." />
      ) : (
        <ScCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[13px]">
              <thead className="bg-sc-page text-[12px] uppercase tracking-wide text-sc-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tên công việc</th>
                  <th className="px-3 py-3 font-semibold">Ngành nghề</th>
                  <th className="px-3 py-3 text-center font-semibold">Ứng viên</th>
                  <th className="px-3 py-3 text-center font-semibold">Phù hợp</th>
                  <th className="px-3 py-3 font-semibold">Ngày đăng</th>
                  <th className="px-3 py-3 font-semibold">Hạn tuyển</th>
                  <th className="px-3 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((j) => <JobRow key={j.id} job={j} onClose={() => setClosing(j)} />)}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line px-4 py-3 text-[13px] text-sc-muted">
            <span>{rows.length} tin · trang {current}/{pages}</span>
            <div className="flex gap-2">
              <ScButton variant="outline" className="h-8 px-3 text-[13px]" disabled={current <= 1} onClick={() => setPage(current - 1)}>Trước</ScButton>
              <ScButton variant="outline" className="h-8 px-3 text-[13px]" disabled={current >= pages} onClick={() => setPage(current + 1)}>Sau</ScButton>
            </div>
          </div>
        </ScCard>
      )}

      <ConfirmDialog
        open={closing !== null}
        title="Đóng tin tuyển dụng?"
        message={closing ? `Tin "${closing.title}" sẽ ngừng nhận hồ sơ mới. Ứng viên đã nộp vẫn được giữ lại.` : ''}
        confirmLabel="Đóng tin" danger loading={close.isPending} onConfirm={confirmClose} onCancel={() => setClosing(null)}
      />
    </ScPage>
  );
}

function JobRow({ job: j, onClose }: { job: EmployerJob; onClose: () => void }) {
  const expired = j.expiresAt ? new Date(j.expiresAt).getTime() < Date.now() : false;
  const icon = 'h-8 w-8 rounded-lg inline-flex items-center justify-center text-sc-primary transition-colors hover:bg-sc-surface';
  return (
    <tr className="border-t border-sc-line align-middle transition-colors hover:bg-sc-page/60">
      <td className="max-w-[280px] px-4 py-3">
        <Link href={`/employer/applicants?jobId=${j.id}`} className="block truncate text-[14px] font-semibold text-sc-ink hover:text-sc-primary">{j.title}</Link>
        <span className="text-[12px] text-sc-muted">{JOB_TYPE_LABEL[j.jobType]} · {j.location}{j.isRemote ? ' · Remote' : ''}</span>
      </td>
      <td className="max-w-[180px] truncate px-3 py-3 text-sc-ink">{j.field}</td>
      <td className="px-3 py-3 text-center">
        <b className="text-[15px] text-sc-primary">{j.applicationCount ?? 0}</b>
        {(j.newApplicationCount ?? 0) > 0 && <span className="ml-1 rounded-full bg-sc-info-bg px-1.5 py-px text-[11px] font-semibold text-sc-primary">+{j.newApplicationCount} mới</span>}
      </td>
      <td className="px-3 py-3 text-center"><b className={cn('text-[15px]', (j.goodFitCount ?? 0) > 0 ? 'text-sc-success-text' : 'text-sc-muted')}>{j.goodFitCount ?? 0}</b></td>
      <td className="whitespace-nowrap px-3 py-3 text-sc-ink">{j.publishedAt ? formatDate(j.publishedAt) : <span className="text-sc-muted">Chưa đăng</span>}</td>
      <td className={cn('whitespace-nowrap px-3 py-3', expired ? 'text-sc-danger-text' : 'text-sc-ink')}>{j.expiresAt
        ? <span title="Ứng viên nộp được đến hết ngày này">{lastDayOf(j.expiresAt).split('-').reverse().join('/')}{expired && j.status === 'PUBLISHED' ? ' · hết hạn' : ''}</span>
        : '—'}</td>
      <td className="px-3 py-3"><ScBadge kind={STATUS_KIND[j.status]} icon={null}>{statusLabel('job', j.status)}</ScBadge></td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-0.5">
          {j.status === 'PUBLISHED' && <Link href={`/jobs/${j.id}`} className={icon} title="Xem tin công khai" aria-label={`Xem tin ${j.title}`}><Eye className="h-4 w-4" /></Link>}
          <Link href={`/employer/applicants?jobId=${j.id}`} className={icon} title="Ứng viên" aria-label={`Ứng viên của ${j.title}`}><Users className="h-4 w-4" /></Link>
          <Link href={`/employer/jobs/${j.id}/edit`} className={icon} title="Chỉnh sửa" aria-label={`Sửa ${j.title}`}><Pencil className="h-4 w-4" /></Link>
          <Link href={`/employer/jobs/new?from=${j.id}`} className={icon} title="Nhân bản" aria-label={`Nhân bản ${j.title}`}><Copy className="h-4 w-4" /></Link>
          {j.status !== 'CLOSED' && (
            <button type="button" onClick={onClose} className={cn(icon, 'text-sc-danger-text hover:bg-rose-50')} title="Đóng tuyển dụng" aria-label={`Đóng ${j.title}`}>
              <XCircle className="h-4 w-4" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
