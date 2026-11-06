'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { PortalShell } from '@/components/layout/portal-shell';
import { useCurrentUser, useLogout } from '@/features/auth/api/auth-api';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import type { Role } from '@/types/role';

/** App-layer composition: the shared PortalShell plus the signed-in account from features/auth. */
export function PortalFrame({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const me = useCurrentUser();
  const logout = useLogout();

  const account = me.data && (
    <div className="flex items-center gap-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-800">{me.data.fullName}</p>
        <p className="truncate text-slate-500">{me.data.email}</p>
      </div>
      <NotificationBell placement="right" className="shrink-0" />
    </div>
  );

  return (
    <PortalShell
      role={role}
      account={account}
      loggingOut={logout.isPending}
      onLogout={() => logout.mutate(undefined, { onSettled: () => router.replace('/login') })}
    >
      {children}
    </PortalShell>
  );
}
