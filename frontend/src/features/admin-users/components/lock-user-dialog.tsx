'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/field';
import type { AdminUser } from '../types';
import { useUserAction } from './use-user-action';

const MAX_REASON = 500;

/** Locking needs a reason (ModerateUserDto); the user's sessions are revoked by Core. */
export function LockUserDialog({
  user,
  onClose,
  title = 'Khoá tài khoản?',
}: {
  user: AdminUser | null;
  onClose: () => void;
  title?: string;
}) {
  const { run, isPending } = useUserAction();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  function close() {
    setReason('');
    setError(undefined);
    onClose();
  }

  function confirm() {
    if (!user) return;
    if (!reason.trim()) return setError('Vui lòng nhập lý do.');
    run(user, 'LOCK', undefined, reason.trim());
    close();
  }

  return (
    <Dialog
      open={user !== null}
      onClose={close}
      title={title}
      description={user ? `${user.fullName} · ${user.email}` : undefined}
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={close} disabled={isPending}>
            Huỷ bỏ
          </Button>
          <Button variant="danger" size="sm" onClick={confirm} loading={isPending}>
            Khoá tài khoản
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">Người dùng sẽ bị đăng xuất khỏi mọi thiết bị và nhận thông báo.</p>
      <Field label="Lý do" id="lock-reason" required error={error} hint={`${reason.length}/${MAX_REASON}`}>
        <Textarea id="lock-reason" rows={3} maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}
