'use client';

import { useState, type FormEvent } from 'react';
import { Crown, UserMinus, UserPlus, Users } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { formatDate } from '@/utils/format';
import { useCompanyMembers, useInviteMember, useRemoveMember } from '../api/company-api';
import type { CompanyMember } from '../types';

/**
 * "Tài khoản HR của công ty" (company_members, migration 0038). Everyone sees the list; only the OWNER invites a
 * colleague (new account + set-password link) or removes one (the account is locked and signed out at once).
 */
export function CompanyMembersPanel() {
  const q = useCompanyMembers();
  const invite = useInviteMember();
  const remove = useRemoveMember();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [confirm, setConfirm] = useState<CompanyMember | null>(null);

  if (q.isPending) return <ScCard className="p-5"><LoadingSkeleton rows={2} /></ScCard>;
  if (q.isError) return <ErrorState title="Không tải được danh sách tài khoản HR" message={q.error.message} onRetry={() => q.refetch()} />;
  const { myRole, max, members } = q.data;
  const owner = myRole === 'OWNER';
  const full = members.length >= max;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) { toast('Nhập họ tên và email của đồng nghiệp.', 'danger'); return; }
    invite.mutate({ email: email.trim(), fullName: fullName.trim() }, {
      onSuccess: (r) => {
        toast(r.inviteSent ? 'Đã tạo tài khoản và gửi liên kết đặt mật khẩu.' : 'Đã tạo tài khoản. Liên kết đặt mật khẩu vừa được gửi gần đây, thử lại sau 1 phút.', 'success');
        setEmail(''); setFullName('');
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-sc-primary"><Users className="h-5 w-5" aria-hidden="true" />Tài khoản HR của công ty</h2>
        <span className="text-[13px] text-sc-muted">{members.length}/{max} tài khoản</span>
      </div>
      <p className="mt-1 text-[13px] text-sc-muted">
        Mọi tài khoản trong danh sách cùng quản lý tin tuyển dụng, ứng viên và lịch phỏng vấn của công ty. Chỉ chủ doanh nghiệp sửa hồ sơ công ty và quản lý tài khoản.
      </p>
      <ul className="mt-4 divide-y divide-sc-line">
        {members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-sc-ink">
                {m.fullName}{m.isMe && <span className="text-[12px] font-normal text-sc-muted">(bạn)</span>}
                {m.role === 'OWNER' && <ScBadge kind="info" icon={<Crown className="h-3 w-3" />}>Chủ doanh nghiệp</ScBadge>}
                {m.status !== 'ACTIVE' && <ScBadge kind="error" icon={null}>{m.status === 'LOCKED' ? 'Đã khoá' : 'Chờ duyệt'}</ScBadge>}
              </p>
              <p className="text-[12px] text-sc-muted">{m.email} · tham gia {formatDate(m.joinedAt)}</p>
            </div>
            {owner && m.role === 'MEMBER' && (
              <button type="button" onClick={() => setConfirm(m)} disabled={remove.isPending}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-sc-danger-text hover:bg-sc-error-bg disabled:opacity-50">
                <UserMinus className="h-4 w-4" aria-hidden="true" />Gỡ
              </button>
            )}
          </li>
        ))}
      </ul>

      {owner && (
        <form onSubmit={submit} noValidate className="mt-4 grid gap-3 border-t border-sc-line pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <ScField label="Họ tên đồng nghiệp" htmlFor="member-name">
            <ScInput id="member-name" maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={full} />
          </ScField>
          <ScField label="Email công việc" htmlFor="member-email">
            <ScInput id="member-email" type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} disabled={full} />
          </ScField>
          <ScButton type="submit" leftIcon={<UserPlus className="h-4 w-4" />} disabled={invite.isPending || full}>
            {invite.isPending ? 'Đang mời…' : 'Mời'}
          </ScButton>
          {full && <p className="text-[12px] text-sc-muted sm:col-span-3">Đã đủ {max} tài khoản; gỡ bớt trước khi mời thêm.</p>}
        </form>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title="Gỡ tài khoản HR này?"
        message={confirm ? `${confirm.fullName} (${confirm.email}) sẽ bị khoá và đăng xuất ngay; tin và ứng viên của công ty vẫn giữ nguyên.` : ''}
        confirmLabel="Gỡ tài khoản"
        danger
        loading={remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && remove.mutate(confirm.userId, {
          onSuccess: () => { toast('Đã gỡ tài khoản.', 'success'); setConfirm(null); },
          onError: (err) => toast(err.message, 'danger'),
        })}
      />
    </ScCard>
  );
}
