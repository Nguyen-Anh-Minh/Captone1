'use client';

import { useToast } from '@/components/feedback/toast';
import { useModerateUser } from '../api/admin-users-api';
import type { AdminUser, UserAction } from '../types';

const DONE: Record<UserAction, (name: string) => string> = {
  APPROVE: (n) => `Đã duyệt tài khoản ${n}.`,
  LOCK: (n) => `Đã khoá tài khoản ${n}.`,
  UNLOCK: (n) => `Đã mở khoá tài khoản ${n}.`,
};

/** Approve / lock / unlock with a toast on result. */
export function useUserAction() {
  const toast = useToast();
  const moderate = useModerateUser();

  function run(user: AdminUser, action: UserAction, onDone?: () => void, reason?: string) {
    moderate.mutate(
      { id: user.id, action, reason },
      {
        onSuccess: () => (onDone ? onDone() : toast(DONE[action](user.fullName), 'success')),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return { run, isPending: moderate.isPending };
}
