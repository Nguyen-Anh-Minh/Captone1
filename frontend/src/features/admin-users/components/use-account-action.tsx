'use client';

import { useState, type ReactNode } from 'react';
import { useToast } from '@/components/feedback/toast';
import { useUserAction } from '../api/admin-users-api';
import type { AdminUser, UserAction } from '../types';
import { ReasonDialog } from '@/components/sc/reason-dialog';

const COPY: Record<UserAction, { title: string; confirm: string; message: (u: AdminUser) => string; done: string; danger?: boolean; reason?: 'required' | 'optional' }> = {
  lock: { title: 'Khoá tài khoản', confirm: 'Khoá', danger: true, reason: 'required', done: 'Đã khoá tài khoản; mọi phiên đăng nhập bị thu hồi.',
    message: (u) => `${u.fullName} (${u.email}) sẽ không đăng nhập được và bị đăng xuất khỏi mọi thiết bị ngay lập tức.` },
  unlock: { title: 'Mở khoá tài khoản', confirm: 'Mở khoá', done: 'Đã mở khoá tài khoản.',
    message: (u) => `${u.fullName} có thể đăng nhập lại.` },
  approve: { title: 'Duyệt tài khoản', confirm: 'Duyệt', done: 'Đã duyệt tài khoản.',
    message: (u) => `Duyệt ${u.fullName}${u.companyName ? ` và xác minh doanh nghiệp "${u.companyName}"` : ''}.` },
  delete: { title: 'Xoá tài khoản (xoá mềm)', confirm: 'Xoá', danger: true, reason: 'optional', done: 'Đã xoá mềm tài khoản. Có thể khôi phục từ bộ lọc "Đã xoá".',
    message: (u) => `${u.fullName} sẽ không đăng nhập được. Dữ liệu (CV, đơn ứng tuyển, lịch sử) được giữ nguyên và có thể khôi phục.` },
  restore: { title: 'Khôi phục tài khoản', confirm: 'Khôi phục', done: 'Đã khôi phục tài khoản.',
    message: (u) => `${u.fullName} trở lại trạng thái trước khi xoá (${u.status === 'LOCKED' ? 'vẫn đang khoá' : 'đăng nhập được'}).` },
  'password-reset': { title: 'Gửi liên kết đặt lại mật khẩu', confirm: 'Gửi liên kết', done: 'Đã gửi liên kết đặt lại mật khẩu (hiệu lực 1 giờ).',
    message: (u) => `Một liên kết dùng một lần được gửi tới ${u.email}. Quản trị viên không xem và không đặt mật khẩu của người dùng.` },
};

/** One confirm dialog for every single-account action; returns `ask(user, action)` and the dialog to render. */
export function useAccountAction(onDone?: (action: UserAction) => void): { ask: (u: AdminUser, a: UserAction) => void; dialog: ReactNode } {
  const [target, setTarget] = useState<{ user: AdminUser; action: UserAction } | null>(null);
  const mutation = useUserAction();
  const toast = useToast();
  const copy = target ? COPY[target.action] : null;

  const dialog = (
    <ReasonDialog
      open={!!target}
      title={copy?.title ?? ''}
      message={target && copy ? copy.message(target.user) : ''}
      reasonLabel={copy?.reason === 'required' ? 'Lý do khoá (bắt buộc, người dùng sẽ thấy)' : copy?.reason === 'optional' ? 'Lý do xoá (không bắt buộc)' : undefined}
      reasonRequired={copy?.reason === 'required'}
      danger={copy?.danger}
      confirmLabel={copy?.confirm ?? ''}
      loading={mutation.isPending}
      onCancel={() => setTarget(null)}
      onConfirm={async (reason) => {
        if (!target || !copy) return;
        try {
          await mutation.mutateAsync({ id: target.user.id, action: target.action, reason });
          toast(copy.done, 'success');
          onDone?.(target.action);
          setTarget(null);
        } catch (e) {
          toast(e instanceof Error ? e.message : 'Không thực hiện được', 'danger');
        }
      }}
    />
  );
  return { ask: (user, action) => setTarget({ user, action }), dialog };
}
