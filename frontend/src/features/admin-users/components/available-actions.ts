import type { AdminUser, UserAction } from '../types';

/**
 * Actions that can succeed for this account, so the screen does not offer a button Core will always refuse.
 * Core still enforces every rule (self, last Admin, version) — this is presentation only.
 */
export function availableActions(u: AdminUser, self: boolean): UserAction[] {
  if (u.deleted) return self ? [] : ['restore'];
  const out: UserAction[] = [];
  if (u.status === 'PENDING') out.push('approve');
  if (u.status === 'LOCKED') out.push('unlock');
  if (u.status !== 'LOCKED') out.push('password-reset');
  if (!self && u.status !== 'LOCKED') out.push('lock');
  if (!self) out.push('delete');
  return out;
}

export const ACTION_LABEL: Record<UserAction, string> = {
  approve: 'Duyệt tài khoản', unlock: 'Mở khoá', lock: 'Khoá tài khoản', delete: 'Xoá (xoá mềm)', restore: 'Khôi phục',
  'password-reset': 'Gửi liên kết đặt lại mật khẩu',
};
