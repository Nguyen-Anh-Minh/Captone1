'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Ban, Building2, CheckCircle2, ExternalLink, MessageSquareWarning, PlayCircle, Search, XCircle, type LucideIcon } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, type ScBadgeKind } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDrawer } from '@/components/sc/drawer';
import { ScInput, ScSelect } from '@/components/sc/field';
import { CompanyLogoImg } from '@/components/sc/logo';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { ReasonDialog } from '@/components/sc/reason-dialog';
import { Pagination } from '@/components/ui/pagination';
import { auditActionLabel } from '@/utils/audit-labels';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime, formatNumber, initialOf } from '@/utils/format';
import { toneOf } from '@/utils/tone';
import {
  useAdminCompanies, useAdminCompany, useCompanyAction, type AdminCompany, type CompanyAction, type CompanyAdminStatus, type CompanyQuery,
} from '../api/admin-companies-api';

const STATUS: Record<CompanyAdminStatus, { label: string; kind: ScBadgeKind }> = {
  PENDING: { label: 'Chờ duyệt', kind: 'score' },
  INFO_REQUESTED: { label: 'Chờ bổ sung', kind: 'info' },
  VERIFIED: { label: 'Đã xác minh', kind: 'success' },
  REJECTED: { label: 'Đã từ chối', kind: 'error' },
  SUSPENDED: { label: 'Tạm ngưng', kind: 'error' },
};
const TABS: (CompanyAdminStatus | 'ALL')[] = ['ALL', 'PENDING', 'INFO_REQUESTED', 'VERIFIED', 'REJECTED', 'SUSPENDED'];

const JOB_STATUS: Record<string, string> = { PUBLISHED: 'Đang tuyển', PENDING: 'Chờ duyệt', REJECTED: 'Bị từ chối', CLOSED: 'Đã đóng', DRAFT: 'Nháp' };

/** Which actions make sense for a company in this status (Core enforces the same rules). */
function actionsFor(c: AdminCompany): CompanyAction[] {
  if (c.status === 'SUSPENDED') return ['UNSUSPEND'];
  const out: CompanyAction[] = [];
  if (c.verificationStatus === 'PENDING') out.push('APPROVE', 'REQUEST_INFO', 'REJECT');
  out.push('SUSPEND');
  return out;
}

const ACTION: Record<CompanyAction, { label: string; icon: LucideIcon; danger?: boolean; reason?: string; message: (c: AdminCompany) => string; done: string }> = {
  APPROVE: { label: 'Duyệt', icon: CheckCircle2, done: 'Đã duyệt doanh nghiệp.',
    message: (c) => `Xác minh "${c.name}" và kích hoạt tài khoản ${c.owner.email} (nếu đang chờ duyệt).` },
  REJECT: { label: 'Từ chối', icon: XCircle, danger: true, reason: 'Lý do từ chối (bắt buộc, nhà tuyển dụng sẽ thấy)', done: 'Đã từ chối doanh nghiệp.',
    message: (c) => `Từ chối "${c.name}". Tài khoản chủ doanh nghiệp vẫn ở trạng thái chờ duyệt và không đăng nhập được.` },
  REQUEST_INFO: { label: 'Yêu cầu bổ sung', icon: MessageSquareWarning, reason: 'Nội dung cần bổ sung (bắt buộc, nhà tuyển dụng sẽ thấy)', done: 'Đã gửi yêu cầu bổ sung.',
    message: (c) => `"${c.name}" vẫn chờ duyệt; nhà tuyển dụng thấy yêu cầu này cho tới khi cập nhật hồ sơ doanh nghiệp.` },
  SUSPEND: { label: 'Tạm ngưng', icon: Ban, danger: true, reason: 'Lý do tạm ngưng (bắt buộc, nhà tuyển dụng sẽ thấy)', done: 'Đã tạm ngưng doanh nghiệp.',
    message: (c) => `Tạm ngưng "${c.name}": ${c.openJobs + c.pendingJobs} tin đang tuyển/chờ duyệt sẽ tạm đóng và nhà tuyển dụng không đăng hay sửa tin được. Mở lại sẽ khôi phục các tin này.` },
  UNSUSPEND: { label: 'Mở lại', icon: PlayCircle, done: 'Đã mở lại doanh nghiệp và khôi phục các tin bị tạm đóng.',
    message: (c) => `Mở lại "${c.name}". Các tin bị đóng do tạm ngưng được khôi phục (trừ tin đã hết hạn hoặc đã thay đổi).` },
};

/** Admin "Quản lý doanh nghiệp" (MASTER PROMPT §22.5). */
export function CompaniesAdmin() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const initial = params.get('status') as CompanyAdminStatus | null;
  const [q, setQ] = useState<CompanyQuery>({ status: initial && initial in STATUS ? initial : 'PENDING', page: 1, size: 20 });
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(params.get('id'));
  const list = useAdminCompanies(q);
  const patch = (n: Partial<CompanyQuery>) => setQ((s) => ({ ...s, ...n, page: n.page ?? 1 }));

  function onSearch(e: FormEvent) {
    e.preventDefault();
    patch({ q: search.trim() || undefined });
  }

  const counts = list.data?.counts ?? {};
  const all = Object.values(counts).reduce((n, v) => n + (v ?? 0), 0);

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle title="Quản lý doanh nghiệp" description="Duyệt, yêu cầu bổ sung, từ chối, tạm ngưng và mở lại doanh nghiệp. Mọi quyết định được ghi vào nhật ký hoạt động." />
      <div role="tablist" aria-label="Trạng thái doanh nghiệp" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = (t === 'ALL' && !q.status) || q.status === t;
          const n = t === 'ALL' ? all : counts[t] ?? 0;
          return (
            <button key={t} role="tab" aria-selected={active} type="button" onClick={() => patch({ status: t === 'ALL' ? undefined : t })}
              className={cn('h-9 rounded-full border px-4 text-[13px] font-semibold transition-colors',
                active ? 'border-sc-primary bg-sc-primary text-white' : 'border-sc-line bg-white text-sc-primary hover:bg-sc-surface/50')}>
              {t === 'ALL' ? 'Tất cả' : STATUS[t].label} <span className={active ? 'text-white/80' : 'text-sc-muted'}>({formatNumber(n)})</span>
            </button>
          );
        })}
      </div>
      <ScCard className="p-4">
        <form onSubmit={onSearch} className="flex flex-wrap gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <label htmlFor="adm-co-search" className="sr-only">Tìm theo tên doanh nghiệp hoặc email chủ tài khoản</label>
            <ScInput id="adm-co-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tên doanh nghiệp hoặc email chủ tài khoản" className="pl-10" />
          </div>
          <label htmlFor="adm-co-sort" className="sr-only">Sắp xếp</label>
          <ScSelect id="adm-co-sort" className="w-52" value={q.sort ?? 'createdAt'} onChange={(e) => patch({ sort: e.target.value as CompanyQuery['sort'] })}>
            <option value="createdAt">Ngày đăng ký</option>
            <option value="name">Tên A–Z</option>
            <option value="openJobs">Nhiều tin đang tuyển</option>
          </ScSelect>
          <ScButton type="submit">Tìm</ScButton>
        </form>
      </ScCard>

      {list.isPending ? <LoadingSkeleton rows={6} className="[&>div]:h-14" />
        : list.isError ? <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
          : list.data.items.length === 0 ? <EmptyState icon={<Building2 className="h-6 w-6" />} title="Không có doanh nghiệp nào" description="Thử bộ lọc khác." />
            : (
              <ScCard className={cn('overflow-hidden', list.isFetching && 'opacity-80')}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-[14px]">
                    <caption className="sr-only">Danh sách doanh nghiệp</caption>
                    <thead className="bg-sc-page text-left text-[12px] font-semibold uppercase tracking-wide text-sc-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3">Doanh nghiệp</th>
                        <th scope="col" className="px-4 py-3">Chủ tài khoản (HR)</th>
                        <th scope="col" className="px-4 py-3">Trạng thái</th>
                        <th scope="col" className="px-4 py-3 text-right">Tin đang tuyển / tổng</th>
                        <th scope="col" className="px-4 py-3">Ngày đăng ký</th>
                        <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">Chi tiết</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sc-line">
                      {list.data.items.map((c) => (
                        <tr key={c.id} className="hover:bg-sc-page/70">
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => setOpenId(c.id)} className="flex items-center gap-3 text-left">
                              {c.logoUrl ? <CompanyLogoImg src={c.logoUrl} alt="" className="h-9 w-9 shrink-0" />
                                : <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold', toneOf(c.name))}>{initialOf(c.name)}</span>}
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-sc-ink hover:text-sc-primary">{c.name}</span>
                                <span className="block truncate text-[12px] text-sc-muted">{[c.industry, c.location].filter(Boolean).join(' · ') || '—'}</span>
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-[13px]">
                            <span className="block text-sc-ink">{c.owner.fullName}</span>
                            <span className="block text-sc-muted">{c.owner.email}</span>
                          </td>
                          <td className="px-4 py-3"><ScBadge kind={STATUS[c.status].kind} icon={null}>{STATUS[c.status].label}</ScBadge></td>
                          <td className="px-4 py-3 text-right text-[13px]">{formatNumber(c.openJobs)} / {formatNumber(c.totalJobs)}{c.pendingJobs ? <span className="block text-[12px] text-sc-muted">{c.pendingJobs} chờ duyệt</span> : null}</td>
                          <td className="px-4 py-3 text-[13px]">{formatDate(c.createdAt)}</td>
                          <td className="px-4 py-3 text-right"><ScButton variant="outline" className="h-9 px-3" onClick={() => setOpenId(c.id)}>Xem</ScButton></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line px-4 py-3">
                  <span className="text-[13px] text-sc-muted">{formatNumber(list.data.total)} doanh nghiệp</span>
                  <Pagination page={q.page} size={q.size} total={list.data.total} onPageChange={(page) => patch({ page })} />
                </div>
              </ScCard>
            )}
      <CompanyDrawer id={openId} onClose={() => { setOpenId(null); if (params.get('id')) router.replace(pathname); }} />
    </ScPage>
  );
}

function CompanyDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useAdminCompany(id);
  const action = useCompanyAction();
  const toast = useToast();
  const [ask, setAsk] = useState<CompanyAction | null>(null);
  const c = detail.data;
  const copy = ask ? ACTION[ask] : null;

  return (
    <ScDrawer open={!!id} title="Chi tiết doanh nghiệp" onClose={onClose}
      footer={c ? actionsFor(c).map((a) => {
        const Icon = ACTION[a].icon;
        return <ScButton key={a} variant={ACTION[a].danger ? 'danger' : a === 'APPROVE' || a === 'UNSUSPEND' ? 'primary' : 'outline'} onClick={() => setAsk(a)} leftIcon={<Icon className="h-4 w-4" />}>{ACTION[a].label}</ScButton>;
      }) : undefined}>
      {detail.isPending ? <LoadingSkeleton rows={5} /> : detail.isError ? <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} /> : c && (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            {c.logoUrl ? <CompanyLogoImg src={c.logoUrl} alt="" className="h-14 w-14" />
              : <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl text-[20px] font-bold', toneOf(c.name))}>{initialOf(c.name)}</span>}
            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold text-sc-ink">{c.name}</p>
              <div className="mt-1 flex flex-wrap gap-1.5"><ScBadge kind={STATUS[c.status].kind} icon={null}>{STATUS[c.status].label}</ScBadge></div>
            </div>
          </div>
          {c.status === 'SUSPENDED' && <Notice tone="error" title={`Tạm ngưng từ ${formatDateTime(c.suspendedAt)}`} text={c.suspensionReason} />}
          {c.infoRequestedAt && <Notice tone="info" title={`Đã yêu cầu bổ sung lúc ${formatDateTime(c.infoRequestedAt)}`} text={c.infoRequestNote} />}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            <Info label="Ngành" value={c.industry} />
            <Info label="Quy mô" value={c.sizeRange} />
            <Info label="Địa điểm" value={c.location} />
            <div className="min-w-0"><dt className="text-sc-muted">Website</dt><dd className="truncate font-medium">
              {c.website ? <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sc-primary hover:underline">{c.website}<ExternalLink className="h-3 w-3" /></a> : '—'}</dd></div>
            <Info label="Ngày đăng ký" value={formatDateTime(c.createdAt)} />
            <Info label="Xác minh lúc" value={c.verifiedAt ? formatDateTime(c.verifiedAt) : null} />
          </dl>
          {c.description && <p className="whitespace-pre-line rounded-xl bg-sc-page p-3 text-[13px] text-sc-ink">{c.description}</p>}

          <section>
            <h3 className="mb-2 text-[15px] font-bold text-sc-primary">Tài khoản HR của doanh nghiệp</h3>
            <div className="flex items-center justify-between rounded-xl border border-sc-line px-3 py-2.5 text-[13px]">
              <span><span className="block font-semibold text-sc-ink">{c.owner.fullName} <span className="font-normal text-sc-muted">(chủ tài khoản)</span></span>
                <span className="block text-sc-muted">{c.owner.email} · {c.owner.deleted ? 'đã xoá' : c.owner.status}</span></span>
              <Link href={`/admin/users?q=${encodeURIComponent(c.owner.email)}`} className="font-semibold text-sc-primary hover:underline">Quản lý tài khoản</Link>
            </div>
            <p className="mt-1 text-[12px] text-sc-muted">Mỗi doanh nghiệp hiện có một tài khoản HR (chủ tài khoản); chưa có mô hình nhiều thành viên.</p>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-sc-primary">Tin tuyển dụng ({c.totalJobs})</h3>
              <Link href={`/admin/jobs?companyId=${c.id}`} className="text-[13px] font-semibold text-sc-primary hover:underline">Quản lý tin của doanh nghiệp</Link>
            </div>
            {c.jobs.length === 0 ? <p className="text-[13px] text-sc-muted">Chưa có tin nào.</p> : (
              <ul className="divide-y divide-sc-line rounded-xl border border-sc-line text-[13px]">
                {c.jobs.slice(0, 8).map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <Link href={`/admin/jobs?id=${j.id}`} className="min-w-0 truncate text-sc-ink hover:text-sc-primary">{j.title}</Link>
                    <span className="shrink-0 text-sc-muted">{JOB_STATUS[j.status] ?? j.status} · {j.applications} đơn</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[15px] font-bold text-sc-primary">Lịch sử kiểm duyệt</h3>
            {c.history.length === 0 && c.moderation.length === 0 ? <p className="text-[13px] text-sc-muted">Chưa có quyết định nào.</p> : (
              <ol className="space-y-2.5 border-l-2 border-sc-line pl-4 text-[13px]">
                {c.history.map((h) => (
                  <li key={h.id}>
                    <p className="font-semibold text-sc-ink">{auditActionLabel(h.action)}{h.outcome !== 'SUCCESS' && <span className="ml-2 text-sc-danger-text">(bị từ chối)</span>}</p>
                    {typeof h.summary?.reason === 'string' && <p className="text-sc-muted">Lý do: {h.summary.reason}</p>}
                    <p className="text-[12px] text-sc-muted">{h.actorName ?? 'Hệ thống'} · {formatDateTime(h.createdAt)}</p>
                  </li>
                ))}
                {c.moderation.map((m, i) => (
                  <li key={`m${i}`}>
                    <p className="font-semibold text-sc-ink">{auditActionLabel(`COMPANY_${m.action}`)}</p>
                    {m.reason && <p className="text-sc-muted">Lý do: {m.reason}</p>}
                    <p className="text-[12px] text-sc-muted">{m.adminName ?? '—'} · {formatDateTime(m.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
      <ReasonDialog
        open={!!ask}
        title={copy ? `${copy.label}: ${c?.name ?? ''}` : ''}
        message={c && copy ? copy.message(c) : ''}
        reasonLabel={copy?.reason}
        reasonRequired={!!copy?.reason}
        danger={copy?.danger}
        confirmLabel={copy?.label ?? ''}
        loading={action.isPending}
        onCancel={() => setAsk(null)}
        onConfirm={async (reason) => {
          if (!c || !ask || !copy) return;
          try {
            await action.mutateAsync({ id: c.id, action: ask, reason });
            toast(copy.done, 'success');
            setAsk(null);
          } catch (e) {
            toast(e instanceof Error ? e.message : 'Không thực hiện được', 'danger');
          }
        }}
      />
    </ScDrawer>
  );
}

function Notice({ tone, title, text }: { tone: 'error' | 'info'; title: string; text: string | null }) {
  return (
    <div className={cn('rounded-xl px-4 py-3 text-[13px]', tone === 'error' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-info-bg text-sc-primary')}>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-0.5">{text}</p>}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null }) {
  return <div className="min-w-0"><dt className="text-sc-muted">{label}</dt><dd className="truncate font-medium text-sc-ink">{value || '—'}</dd></div>;
}
