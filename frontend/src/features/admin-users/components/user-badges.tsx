import { ScBadge } from '@/components/sc/badge';
import type { Role } from '@/types/role';
import { ROLE_LABEL, type AdminUser } from '../types';

export function RoleBadge({ role }: { role: Role }) {
  return <ScBadge kind={role === 'ADMIN' ? 'match' : 'neutral'} icon={null}>{ROLE_LABEL[role]}</ScBadge>;
}

/** Deleted first (it hides the status), then LOCKED / PENDING / ACTIVE. */
export function UserStatusBadge({ user }: { user: Pick<AdminUser, 'status' | 'deleted'> }) {
  if (user.deleted) return <ScBadge kind="error" icon={null}>Đã xoá</ScBadge>;
  if (user.status === 'LOCKED') return <ScBadge kind="error">Đã khoá</ScBadge>;
  if (user.status === 'PENDING') return <ScBadge kind="score" icon={null}>Chờ duyệt</ScBadge>;
  return <ScBadge kind="success">Hoạt động</ScBadge>;
}
