'use client';

import { useEffect, useRef } from 'react';
import { KeyRound, Lock, LockOpen, Pencil, RotateCcw, ShieldCheck, Trash2, X, type LucideIcon } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { AUDIT_OUTCOME_LABEL, auditActionLabel } from '@/utils/audit-labels';
import { cn } from '@/utils/cn';
import { formatDateTime, formatNumber, initialOf } from '@/utils/format';
import { toneOf } from '@/utils/tone';
import { useAdminUser } from '../api/admin-users-api';
import type { AuditItem, UserAction } from '../types';
import { ACTION_LABEL, availableActions } from './available-actions';
import { RoleBadge, UserStatusBadge } from './user-badges';
import { useAccountAction } from './use-account-action';

const ICON: Record<UserAction, LucideIcon> = {
  approve: ShieldCheck, unlock: LockOpen, lock: Lock, delete: Trash2, restore: RotateCcw, 'password-reset': KeyRound,
};

/** Readable change summary; keys never include secrets (Core filters them before writing). */
function summaryText(item: AuditItem): string | null {
  const s = item.summary;
  if (!s) return null;
  const parts: string[] = [];
  const role = s.role as { from?: string; to?: string } | string | undefined;
  if (role && typeof role === 'object') parts.push(`vai trò ${role.from} → ${role.to}`);
  if (typeof s.from === 'string' && typeof s.to === 'string') parts.push(`${s.from} → ${s.to}`);
  if (s.fullName) parts.push('họ tên');
  if (s.phone) parts.push('số điện thoại');
  if (typeof s.reason === 'string' && s.reason) parts.push(`lý do: ${s.reason}`);
  return parts.length ? parts.join(' · ') : null;
}

/** Right-hand detail drawer (native <dialog>: focus trap, Esc closes). */
export function UserDrawer({ id, selfId, onClose, onEdit }: { id: string | null; selfId?: string; onClose: () => void; onEdit: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const user = useAdminUser(id);
  const { ask, dialog } = useAccountAction();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (id && !d.open) d.showModal();
    if (!id && d.open) d.close();
  }, [id]);

  const u = user.data;
  const self = !!u && u.id === selfId;

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Chi tiết người dùng"
      className="fixed inset-y-0 right-0 m-0 ml-auto h-full max-h-none w-full max-w-[520px] border-l border-sc-line bg-white p-0 shadow-modal backdrop:bg-sc-ink/40 open:animate-fade-up motion-reduce:open:animate-none">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-sc-line px-6 py-4">
          <h2 className="text-[18px] font-bold text-sc-primary">Chi tiết người dùng</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-sc-muted hover:bg-sc-page hover:text-sc-primary"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!id ? null : user.isPending ? <LoadingSkeleton rows={5} /> : user.isError ? (
            <ErrorState message={user.error.message} onRetry={() => user.refetch()} />
          ) : u && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <span className={cn('flex h-14 w-14 items-center justify-center rounded-full text-[20px] font-bold', toneOf(u.fullName))}>{initialOf(u.fullName)}</span>
                <div className="min-w-0">
                  <p className="truncate text-[18px] font-bold text-sc-ink">{u.fullName}{self && <span className="ml-2 text-[12px] font-medium text-sc-muted">(bạn)</span>}</p>
                  <p className="truncate text-[13px] text-sc-muted">{u.email}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5"><RoleBadge role={u.role} /><UserStatusBadge user={u} />
                    {u.emailVerified ? <ScBadge kind="success">Email đã xác thực</ScBadge> : <ScBadge kind="neutral" icon={null}>Email chưa xác thực</ScBadge>}</div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                <Info label="Số điện thoại" value={u.phone ?? '—'} />
                <Info label="Doanh nghiệp" value={u.companyName ?? '—'} />
                <Info label="Ngày tạo" value={formatDateTime(u.createdAt)} />
                <Info label="Đăng nhập gần nhất" value={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Chưa đăng nhập'} />
                {u.deleted && <Info label="Đã xoá lúc" value={formatDateTime(u.deletedAt)} />}
                <Info label="Phiên đăng nhập còn hiệu lực" value={formatNumber(u.counts.activeSessions)} />
              </dl>

              <div className="grid grid-cols-3 gap-3">
                {[['CV', u.counts.cvs], ['Đơn ứng tuyển', u.counts.applications], ['Tin tuyển dụng', u.counts.jobs]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-sc-page px-3 py-2.5 text-center">
                    <p className="text-[20px] font-bold text-sc-primary">{formatNumber(v as number)}</p>
                    <p className="text-[12px] text-sc-muted">{k}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {!u.deleted && <ScButton variant="outline" onClick={() => onEdit(u.id)} leftIcon={<Pencil className="h-4 w-4" />}>Chỉnh sửa</ScButton>}
                {availableActions(u, self).map((a) => {
                  const Icon = ICON[a];
                  return (
                    <ScButton key={a} variant={a === 'lock' || a === 'delete' ? 'danger' : 'outline'} onClick={() => ask(u, a)} leftIcon={<Icon className="h-4 w-4" />}>
                      {ACTION_LABEL[a]}
                    </ScButton>
                  );
                })}
              </div>

              <section>
                <h3 className="mb-2 text-[15px] font-bold text-sc-primary">Lịch sử hoạt động quản trị</h3>
                {u.history.length === 0 && u.moderation.length === 0 ? (
                  <p className="text-[13px] text-sc-muted">Chưa có thao tác quản trị nào trên tài khoản này.</p>
                ) : (
                  <ol className="space-y-3 border-l-2 border-sc-line pl-4">
                    {u.history.map((h) => (
                      <li key={h.id} className="relative text-[13px]">
                        <span className={cn('absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full', h.outcome === 'SUCCESS' ? 'bg-sc-primary' : 'bg-sc-danger-text')} aria-hidden="true" />
                        <p className="font-semibold text-sc-ink">{auditActionLabel(h.action)}
                          {h.outcome !== 'SUCCESS' && <span className="ml-2 text-[12px] font-medium text-sc-danger-text">({AUDIT_OUTCOME_LABEL[h.outcome]})</span>}</p>
                        {summaryText(h) && <p className="text-sc-muted">{summaryText(h)}</p>}
                        <p className="text-[12px] text-sc-muted">{h.actorName ?? 'Hệ thống'} · {formatDateTime(h.createdAt)}</p>
                      </li>
                    ))}
                    {u.moderation.map((m, i) => (
                      <li key={`m${i}`} className="relative text-[13px]">
                        <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-sc-line" aria-hidden="true" />
                        <p className="font-semibold text-sc-ink">Kiểm duyệt: {m.action}</p>
                        {m.reason && <p className="text-sc-muted">Lý do: {m.reason}</p>}
                        <p className="text-[12px] text-sc-muted">{m.adminName ?? '—'} · {formatDateTime(m.createdAt)}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
      {dialog}
    </dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sc-muted">{label}</dt>
      <dd className="truncate font-medium text-sc-ink">{value}</dd>
    </div>
  );
}
