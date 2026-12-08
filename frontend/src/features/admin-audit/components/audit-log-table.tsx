'use client';

import { useState } from 'react';
import { History, X } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScBadge } from '@/components/sc/badge';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { Pagination } from '@/components/ui/pagination';
import { AUDIT_OUTCOME_LABEL, AUDIT_TARGET_LABEL, auditActionLabel } from '@/utils/audit-labels';
import { cn } from '@/utils/cn';
import { formatDateTime, formatNumber } from '@/utils/format';
import { useAuditActions, useAuditLogs, type AuditLog, type AuditOutcome, type AuditQuery } from '../api/audit-api';

/** Short, safe rendering of the stored summary (keys only from Core's allow-list). */
function describe(l: AuditLog): string {
  const s = l.summary;
  if (!s) return '';
  const out: string[] = [];
  const role = s.role;
  if (role && typeof role === 'object') {
    const r = role as { from?: string; to?: string };
    out.push(`vai trò ${r.from} → ${r.to}`);
  } else if (typeof role === 'string') out.push(`vai trò ${role}`);
  if (typeof s.from === 'string' && typeof s.to === 'string') out.push(`${s.from} → ${s.to}`);
  else if (typeof s.from === 'string') out.push(`từ trạng thái ${s.from}`);
  if (typeof s.status === 'string' && l.outcome === 'DENIED') out.push(`trạng thái ${s.status}`);
  if (s.fullName) out.push('đổi họ tên');
  if (s.phone) out.push('đổi số điện thoại');
  if (typeof s.rows === 'number') out.push(`${formatNumber(s.rows)} dòng${s.capped ? ' (đã giới hạn)' : ''}`);
  if (typeof s.reason === 'string' && s.reason) out.push(`lý do: ${s.reason}`);
  return out.join(' · ');
}

/** Admin "Nhật ký hoạt động" (MASTER PROMPT §22.11): read-only, filterable, paginated. */
export function AuditLogTable() {
  const [q, setQ] = useState<AuditQuery>({ page: 1, size: 20 });
  const logs = useAuditLogs(q);
  const actions = useAuditActions();
  const patch = (next: Partial<AuditQuery>) => setQ((s) => ({ ...s, ...next, page: next.page ?? 1 }));
  const filtered = !!(q.action || q.targetType || q.outcome || q.from || q.to);

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle title="Nhật ký hoạt động" description="Ai đã làm gì, trên đối tượng nào, khi nào và kết quả. Nhật ký chỉ đọc; không lưu mật khẩu, token hay nội dung CV." />
      <ScCard className="flex flex-wrap items-end gap-3 p-4">
        <label className="text-[13px] text-sc-muted">Thao tác
          <ScSelect className="mt-1 w-60" value={q.action ?? ''} onChange={(e) => patch({ action: e.target.value || undefined })}>
            <option value="">Tất cả thao tác</option>
            {(actions.data ?? []).map((a) => <option key={a} value={a}>{auditActionLabel(a)}</option>)}
          </ScSelect>
        </label>
        <label className="text-[13px] text-sc-muted">Đối tượng
          <ScSelect className="mt-1 w-44" value={q.targetType ?? ''} onChange={(e) => patch({ targetType: e.target.value || undefined })}>
            <option value="">Tất cả</option>
            {['USER', 'COMPANY', 'JOB', 'CV_VERSION', 'AI_MODEL'].map((t) => <option key={t} value={t}>{AUDIT_TARGET_LABEL[t]}</option>)}
          </ScSelect>
        </label>
        <label className="text-[13px] text-sc-muted">Kết quả
          <ScSelect className="mt-1 w-40" value={q.outcome ?? ''} onChange={(e) => patch({ outcome: (e.target.value || undefined) as AuditOutcome | undefined })}>
            <option value="">Tất cả</option>
            {(['SUCCESS', 'DENIED', 'FAILED'] as const).map((o) => <option key={o} value={o}>{AUDIT_OUTCOME_LABEL[o]}</option>)}
          </ScSelect>
        </label>
        <label className="text-[13px] text-sc-muted">Từ ngày
          <ScInput type="date" className="mt-1 w-44" value={q.from ?? ''} max={q.to} onChange={(e) => patch({ from: e.target.value || undefined })} />
        </label>
        <label className="text-[13px] text-sc-muted">Đến ngày
          <ScInput type="date" className="mt-1 w-44" value={q.to ?? ''} min={q.from} onChange={(e) => patch({ to: e.target.value || undefined })} />
        </label>
        {filtered && (
          <button type="button" onClick={() => setQ({ page: 1, size: q.size })} className="inline-flex h-11 items-center gap-1 rounded-[10px] px-3 text-[13px] font-semibold text-sc-muted hover:bg-sc-page hover:text-sc-primary">
            <X className="h-4 w-4" /> Xoá bộ lọc
          </button>
        )}
      </ScCard>

      {logs.isPending ? <LoadingSkeleton rows={6} className="[&>div]:h-12" />
        : logs.isError ? <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} />
          : logs.data.items.length === 0 ? (
            <EmptyState icon={<History className="h-6 w-6" />} title={filtered ? 'Không có bản ghi khớp bộ lọc' : 'Chưa có thao tác quản trị nào được ghi'} />
          ) : (
            <ScCard className={cn('overflow-hidden', logs.isFetching && 'opacity-80')}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-[14px]">
                  <caption className="sr-only">Nhật ký hoạt động quản trị</caption>
                  <thead className="bg-sc-page text-left text-[12px] font-semibold uppercase tracking-wide text-sc-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Thời điểm</th>
                      <th scope="col" className="px-4 py-3">Người thực hiện</th>
                      <th scope="col" className="px-4 py-3">Thao tác</th>
                      <th scope="col" className="px-4 py-3">Đối tượng</th>
                      <th scope="col" className="px-4 py-3">Kết quả</th>
                      <th scope="col" className="px-4 py-3">Chi tiết</th>
                      <th scope="col" className="px-4 py-3">Mã yêu cầu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sc-line">
                    {logs.data.items.map((l) => (
                      <tr key={l.id} className="align-top hover:bg-sc-page/70">
                        <td className="whitespace-nowrap px-4 py-3 text-[13px]">{formatDateTime(l.createdAt)}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-sc-ink">{l.actorName ?? 'Không rõ'}</p>
                          <p className="text-[12px] text-sc-muted">{l.actorEmail ?? l.actorRole}</p>
                        </td>
                        <td className="px-4 py-3 font-medium text-sc-ink">{auditActionLabel(l.action)}</td>
                        <td className="px-4 py-3 text-[13px]">
                          {AUDIT_TARGET_LABEL[l.targetType] ?? l.targetType}
                          {l.targetId && <span className="block font-mono text-[11px] text-sc-muted" title={l.targetId}>{l.targetId.slice(0, 8)}…</span>}
                        </td>
                        <td className="px-4 py-3">
                          <ScBadge kind={l.outcome === 'SUCCESS' ? 'success' : 'error'} icon={null}>{AUDIT_OUTCOME_LABEL[l.outcome]}</ScBadge>
                        </td>
                        <td className="max-w-[280px] px-4 py-3 text-[13px] text-sc-muted">{describe(l) || '—'}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-sc-muted">{l.requestId ? <span title={l.requestId}>{l.requestId.slice(0, 8)}…</span> : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line px-4 py-3">
                <span className="text-[13px] text-sc-muted">{formatNumber(logs.data.total)} bản ghi</span>
                <Pagination page={q.page} size={q.size} total={logs.data.total} onPageChange={(page) => patch({ page })} />
              </div>
            </ScCard>
          )}
    </ScPage>
  );
}
