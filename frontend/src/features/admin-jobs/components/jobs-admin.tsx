'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Briefcase, CheckCircle2, Copy, Download, EyeOff, PlayCircle, Search, X, XCircle, type LucideIcon } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, type ScBadgeKind } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDrawer } from '@/components/sc/drawer';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { ReasonDialog } from '@/components/sc/reason-dialog';
import { SECTORS } from '@/config/sectors';
import { Pagination } from '@/components/ui/pagination';
import { ApiError } from '@/types/api';
import { auditActionLabel } from '@/utils/audit-labels';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime, formatNumber, formatSalaryRange } from '@/utils/format';
import {
  downloadJobsCsv, useAdminJob, useAdminJobs, useJobAction, type AdminJob, type AdminJobDetail, type JobAction, type JobQualityFlag, type JobQuery,
} from '../api/admin-jobs-api';

const STATUS: Record<string, { label: string; kind: ScBadgeKind }> = {
  PUBLISHED: { label: 'Đang tuyển', kind: 'success' }, PENDING: { label: 'Chờ duyệt', kind: 'score' },
  REJECTED: { label: 'Bị từ chối', kind: 'error' }, CLOSED: { label: 'Đã đóng', kind: 'neutral' }, DRAFT: { label: 'Nháp', kind: 'neutral' },
};
const FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Mọi trạng thái' }, { value: 'OPEN', label: 'Đang tuyển (còn hạn)' }, { value: 'EXPIRED', label: 'Đang tuyển nhưng hết hạn' },
  { value: 'PENDING', label: 'Chờ duyệt' }, { value: 'REJECTED', label: 'Bị từ chối' }, { value: 'CLOSED', label: 'Đã đóng' },
];
const QUALITY: Record<JobQualityFlag, string> = {
  NO_SKILLS: 'Chưa có kỹ năng', NO_SALARY: 'Chưa có lương', SHORT_DESCRIPTION: 'Mô tả ngắn', SHORT_REQUIREMENTS: 'Yêu cầu ngắn',
  NO_DEADLINE: 'Chưa có hạn', EXPIRED_OPEN: 'Hết hạn vẫn mở', DUPLICATE: 'Có thể trùng lặp',
};
const KIND_LABEL: Record<string, string> = { DEGREE: 'Bằng cấp', MAJOR: 'Chuyên ngành', CERTIFICATION: 'Chứng chỉ', LICENSE: 'Giấy phép' };

function isExpired(j: Pick<AdminJob, 'expiresAt'>) {
  return !!j.expiresAt && new Date(j.expiresAt) <= new Date();
}

/** Actions Core can accept for this job (reopen also needs the last decision to be an Admin close; Core checks). */
function actionsFor(j: AdminJob | AdminJobDetail): JobAction[] {
  if (j.status === 'PENDING') return ['approve', 'reject', 'close'];
  if (j.status === 'PUBLISHED') return ['close'];
  if (j.status === 'CLOSED' && !j.company.suspended && !isExpired(j)) return ['reopen'];
  return [];
}

const ACTION: Record<JobAction, { label: string; icon: LucideIcon; danger?: boolean; reason?: string; message: string; done: string }> = {
  approve: { label: 'Duyệt', icon: CheckCircle2, message: 'Tin được công khai cho ứng viên và AI phân tích kỹ năng.', done: 'Đã duyệt tin.' },
  reject: { label: 'Từ chối', icon: XCircle, danger: true, reason: 'Lý do từ chối (bắt buộc, nhà tuyển dụng sẽ thấy)', message: 'Tin không được công khai.', done: 'Đã từ chối tin.' },
  close: { label: 'Đóng / ẩn tin', icon: EyeOff, danger: true, reason: 'Lý do đóng (bắt buộc, nhà tuyển dụng sẽ thấy)', message: 'Tin bị ẩn khỏi tìm kiếm và gợi ý việc làm. Đơn đã nộp được giữ nguyên.', done: 'Đã đóng tin.' },
  reopen: { label: 'Mở lại', icon: PlayCircle, message: 'Chỉ mở lại được tin do quản trị viên đóng, còn hạn và doanh nghiệp không bị tạm ngưng.', done: 'Đã mở lại tin.' },
};

/** Admin "Quản lý tin tuyển dụng" (MASTER PROMPT §22.6): every job, not only the moderation queue. */
export function JobsAdmin() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [q, setQ] = useState<JobQuery>({ companyId: params.get('companyId') ?? undefined, status: params.get('status') ?? undefined, page: 1, size: 20 });
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(params.get('id'));
  const [exporting, setExporting] = useState(false);
  const jobs = useAdminJobs(q);
  const patch = (n: Partial<JobQuery>) => setQ((s) => ({ ...s, ...n, page: n.page ?? 1 }));
  const filtered = !!(q.q || q.status || q.companyId || q.sector || q.duplicates);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    patch({ q: search.trim() || undefined });
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadJobsCsv(q);
      toast('Đã tải CSV theo bộ lọc hiện tại (tối đa 5 000 dòng).', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Không xuất được CSV', 'danger');
    } finally {
      setExporting(false);
    }
  }

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle
        title="Quản lý tin tuyển dụng"
        description="Toàn bộ tin của mọi doanh nghiệp: duyệt, từ chối, đóng hoặc mở lại kèm lý do. Quản trị viên không sửa nội dung do nhà tuyển dụng viết."
        actions={<ScButton variant="outline" onClick={onExport} disabled={exporting} leftIcon={<Download className="h-4 w-4" />}>{exporting ? 'Đang xuất…' : 'Xuất CSV'}</ScButton>}
      />
      <ScCard className="space-y-3 p-4">
        <form onSubmit={onSearch} className="flex flex-wrap gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <label htmlFor="adm-job-search" className="sr-only">Tìm theo tiêu đề hoặc doanh nghiệp</label>
            <ScInput id="adm-job-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tiêu đề tin hoặc tên doanh nghiệp" className="pl-10" />
          </div>
          <label htmlFor="adm-job-status" className="sr-only">Trạng thái</label>
          <ScSelect id="adm-job-status" className="w-56" value={q.status ?? ''} onChange={(e) => patch({ status: e.target.value || undefined })}>
            {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </ScSelect>
          <label htmlFor="adm-job-sector" className="sr-only">Ngành</label>
          <ScSelect id="adm-job-sector" className="w-56" value={q.sector ?? ''} onChange={(e) => patch({ sector: e.target.value || undefined })}>
            <option value="">Mọi ngành</option>
            {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
          </ScSelect>
          <label htmlFor="adm-job-sort" className="sr-only">Sắp xếp</label>
          <ScSelect id="adm-job-sort" className="w-48" value={q.sort ?? 'createdAt'} onChange={(e) => patch({ sort: e.target.value as JobQuery['sort'] })}>
            <option value="createdAt">Mới tạo</option>
            <option value="publishedAt">Mới đăng</option>
            <option value="applications">Nhiều đơn</option>
            <option value="title">Tiêu đề A–Z</option>
          </ScSelect>
          <ScButton type="submit">Tìm</ScButton>
        </form>
        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <label className="inline-flex items-center gap-2 text-sc-ink">
            <input type="checkbox" className="h-4 w-4 accent-sc-primary" checked={!!q.duplicates} onChange={(e) => patch({ duplicates: e.target.checked || undefined })} />
            Chỉ tin có thể trùng lặp
          </label>
          {q.companyId && <ScBadge kind="info" icon={null}>Đang lọc theo một doanh nghiệp</ScBadge>}
          {filtered && (
            <button type="button" onClick={() => { setSearch(''); setQ({ page: 1, size: q.size }); }} className="inline-flex items-center gap-1 font-semibold text-sc-muted hover:text-sc-primary">
              <X className="h-4 w-4" /> Xoá bộ lọc
            </button>
          )}
        </div>
      </ScCard>

      {jobs.isPending ? <LoadingSkeleton rows={6} className="[&>div]:h-14" />
        : jobs.isError ? <ErrorState message={jobs.error.message} onRetry={() => jobs.refetch()} />
          : jobs.data.items.length === 0 ? <EmptyState icon={<Briefcase className="h-6 w-6" />} title="Không có tin nào khớp bộ lọc" />
            : (
              <ScCard className={cn('overflow-hidden', jobs.isFetching && 'opacity-80')}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-[14px]">
                    <caption className="sr-only">Danh sách tin tuyển dụng</caption>
                    <thead className="bg-sc-page text-left text-[12px] font-semibold uppercase tracking-wide text-sc-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3">Tin tuyển dụng</th>
                        <th scope="col" className="px-4 py-3">Doanh nghiệp</th>
                        <th scope="col" className="px-4 py-3">Trạng thái</th>
                        <th scope="col" className="px-4 py-3">Kiểm tra nội dung</th>
                        <th scope="col" className="px-4 py-3 text-right">Đơn</th>
                        <th scope="col" className="px-4 py-3">Ngày tạo</th>
                        <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">Chi tiết</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sc-line">
                      {jobs.data.items.map((j) => (
                        <tr key={j.id} className="align-top hover:bg-sc-page/70">
                          <td className="max-w-[300px] px-4 py-3">
                            <button type="button" onClick={() => setOpenId(j.id)} className="block text-left font-semibold text-sc-ink hover:text-sc-primary">{j.title}</button>
                            <span className="block text-[12px] text-sc-muted">{j.sector} · {j.location}</span>
                          </td>
                          <td className="px-4 py-3 text-[13px]">
                            <Link href={`/admin/companies?id=${j.company.id}`} className="text-sc-ink hover:text-sc-primary">{j.company.name}</Link>
                            {j.company.suspended && <span className="block text-[12px] text-sc-danger-text">Doanh nghiệp tạm ngưng</span>}
                          </td>
                          <td className="px-4 py-3">
                            <JobStatusBadge job={j} />
                          </td>
                          <td className="max-w-[240px] px-4 py-3">
                            {j.quality.length === 0 ? <span className="text-[12px] text-sc-success-text">Đủ thông tin</span> : (
                              <div className="flex flex-wrap gap-1">
                                {j.quality.map((f) => <span key={f} className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', f === 'DUPLICATE' || f === 'EXPIRED_OPEN' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-match-bg text-sc-match-text')}>{QUALITY[f]}</span>)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-[13px]">{formatNumber(j.applications)}</td>
                          <td className="px-4 py-3 text-[13px]">{formatDate(j.createdAt)}</td>
                          <td className="px-4 py-3 text-right"><ScButton variant="outline" className="h-9 px-3" onClick={() => setOpenId(j.id)}>Xem</ScButton></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line px-4 py-3">
                  <span className="text-[13px] text-sc-muted">{formatNumber(jobs.data.total)} tin</span>
                  <Pagination page={q.page} size={q.size} total={jobs.data.total} onPageChange={(page) => patch({ page })} />
                </div>
              </ScCard>
            )}
      <JobDrawer id={openId} onOpen={setOpenId} onClose={() => { setOpenId(null); if (params.get('id')) router.replace(pathname); }} />
    </ScPage>
  );
}

function JobStatusBadge({ job }: { job: Pick<AdminJob, 'status' | 'expiresAt'> }) {
  if (job.status === 'PUBLISHED' && isExpired(job)) return <ScBadge kind="error" icon={null}>Hết hạn</ScBadge>;
  const s = STATUS[job.status] ?? { label: job.status, kind: 'neutral' as const };
  return <ScBadge kind={s.kind} icon={null}>{s.label}</ScBadge>;
}

function JobDrawer({ id, onOpen, onClose }: { id: string | null; onOpen: (id: string) => void; onClose: () => void }) {
  const detail = useAdminJob(id);
  const action = useJobAction();
  const toast = useToast();
  const [ask, setAsk] = useState<JobAction | null>(null);
  const j = detail.data;
  const copy = ask ? ACTION[ask] : null;

  return (
    <ScDrawer open={!!id} title="Chi tiết tin tuyển dụng" onClose={onClose}
      footer={j ? actionsFor(j).map((a) => {
        const Icon = ACTION[a].icon;
        return <ScButton key={a} variant={ACTION[a].danger ? 'danger' : a === 'approve' || a === 'reopen' ? 'primary' : 'outline'} onClick={() => setAsk(a)} leftIcon={<Icon className="h-4 w-4" />}>{ACTION[a].label}</ScButton>;
      }) : undefined}>
      {detail.isPending ? <LoadingSkeleton rows={6} /> : detail.isError ? <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} /> : j && (
        <div className="space-y-5 text-[13px]">
          <div>
            <p className="text-[18px] font-bold text-sc-ink">{j.title}</p>
            <p className="text-sc-muted">{j.company.name} · {j.sector} · {j.location}</p>
            <div className="mt-2 flex flex-wrap gap-1.5"><JobStatusBadge job={j} />{j.company.suspended && <ScBadge kind="error" icon={null}>Doanh nghiệp tạm ngưng</ScBadge>}</div>
          </div>
          {j.quality.length > 0 && (
            <div className="rounded-xl bg-sc-match-bg px-4 py-3 text-sc-match-text">
              <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" /> Kiểm tra nội dung</p>
              <ul className="mt-1 list-disc pl-5">{j.quality.map((f) => <li key={f}>{QUALITY[f]}</li>)}</ul>
            </div>
          )}
          {j.duplicateJobs.length > 0 && (
            <div className="rounded-xl border border-sc-danger-text/30 px-4 py-3">
              <p className="flex items-center gap-1.5 font-semibold text-sc-danger-text"><Copy className="h-4 w-4" /> Tin cùng tiêu đề của doanh nghiệp này</p>
              <ul className="mt-1 space-y-1">
                {j.duplicateJobs.map((d) => (
                  <li key={d.id}><button type="button" onClick={() => onOpen(d.id)} className="text-sc-primary hover:underline">{d.title}</button>
                    <span className="text-sc-muted"> · {STATUS[d.status]?.label ?? d.status} · {formatDate(d.createdAt)}</span></li>
                ))}
              </ul>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Info label="Lương" value={formatSalaryRange(j.salaryMin, j.salaryMax)} />
            <Info label="Kinh nghiệm" value={j.experienceMonths ? `${j.experienceMonths} tháng` : 'Không yêu cầu'} />
            <Info label="Ngày tạo" value={formatDateTime(j.createdAt)} />
            <Info label="Hạn ứng tuyển" value={j.expiresAt ? formatDate(j.expiresAt) : '—'} />
            <Info label="Cập nhật lần cuối" value={formatDateTime(j.updatedAt)} />
            <Info label="Đơn ứng tuyển" value={formatNumber(j.applications)} />
          </dl>
          <Block title="Mô tả" text={j.description} />
          <Block title="Yêu cầu" text={j.requirements} />
          {j.benefits && <Block title="Quyền lợi" text={j.benefits} />}
          <section>
            <h3 className="mb-1.5 text-[15px] font-bold text-sc-primary">Kỹ năng ({j.skills.length})</h3>
            {j.skills.length === 0 ? <p className="text-sc-muted">Chưa có kỹ năng.</p> : (
              <div className="flex flex-wrap gap-1.5">
                {j.skills.map((s) => <span key={s.name} className={cn('rounded-full px-2.5 py-1 text-[12px] font-semibold', s.requirement === 'REQUIRED' ? 'bg-sc-info-bg text-sc-primary' : 'border border-sc-line text-sc-muted')}>{s.name}{s.requirement === 'REQUIRED' ? ' · bắt buộc' : ''}</span>)}
              </div>
            )}
          </section>
          {j.qualifications.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-[15px] font-bold text-sc-primary">Bằng cấp, chứng chỉ, giấy phép</h3>
              <ul className="space-y-1">{j.qualifications.map((x, i) => <li key={i}>{KIND_LABEL[x.kind] ?? x.kind}: {x.name} <span className="text-sc-muted">({x.requirement === 'REQUIRED' ? 'bắt buộc' : 'ưu tiên'})</span></li>)}</ul>
            </section>
          )}
          <section>
            <h3 className="mb-1.5 text-[15px] font-bold text-sc-primary">Lịch sử kiểm duyệt</h3>
            {j.history.length === 0 && j.moderation.length === 0 ? <p className="text-sc-muted">Chưa có quyết định nào.</p> : (
              <ol className="space-y-2 border-l-2 border-sc-line pl-4">
                {j.history.map((h) => (
                  <li key={h.id}><p className="font-semibold text-sc-ink">{auditActionLabel(h.action)}</p>
                    {typeof h.summary?.reason === 'string' && <p className="text-sc-muted">Lý do: {h.summary.reason}</p>}
                    <p className="text-[12px] text-sc-muted">{h.actorName ?? 'Hệ thống'} · {formatDateTime(h.createdAt)}</p></li>
                ))}
                {j.moderation.map((m, i) => (
                  <li key={`m${i}`}><p className="font-semibold text-sc-ink">{auditActionLabel(`JOB_${m.action}`)}</p>
                    {m.reason && <p className="text-sc-muted">Lý do: {m.reason}</p>}
                    <p className="text-[12px] text-sc-muted">{m.adminName ?? '—'} · {formatDateTime(m.createdAt)}</p></li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
      <ReasonDialog
        open={!!ask}
        title={copy ? `${copy.label}: ${j?.title ?? ''}` : ''}
        message={copy?.message ?? ''}
        reasonLabel={copy?.reason}
        reasonRequired={!!copy?.reason}
        danger={copy?.danger}
        confirmLabel={copy?.label ?? ''}
        loading={action.isPending}
        onCancel={() => setAsk(null)}
        onConfirm={async (reason) => {
          if (!j || !ask || !copy) return;
          try {
            await action.mutateAsync({ id: j.id, action: ask, updatedAt: j.updatedAt, reason });
            toast(copy.done, 'success');
            setAsk(null);
          } catch (e) {
            if (e instanceof ApiError && e.status === 409) await detail.refetch();
            toast(e instanceof Error ? e.message : 'Không thực hiện được', 'danger');
          }
        }}
      />
    </ScDrawer>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <section>
      <h3 className="mb-1 text-[15px] font-bold text-sc-primary">{title}</h3>
      <p className="max-h-48 overflow-y-auto whitespace-pre-line rounded-xl bg-sc-page p-3 text-sc-ink">{text}</p>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-sc-muted">{label}</dt><dd className="truncate font-medium text-sc-ink">{value}</dd></div>;
}
