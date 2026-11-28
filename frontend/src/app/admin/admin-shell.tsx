'use client';

import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ScPortalShell, type Crumb } from '@/components/sc/portal-shell';
import { ADMIN_SIDEBAR } from '@/config/portal-sidebar';
import { useCurrentUser, useLogout } from '@/features/auth/api/auth-api';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import { initialOf } from '@/utils/format';

/** Breadcrumb from the sidebar item that matches the path (longest first). */
function crumbsFor(pathname: string): Crumb[] {
  const item = ADMIN_SIDEBAR.flatMap((g) => g.items)
    .filter((i) => pathname === i.href || (!i.exact && pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!item || item.href === '/admin') return [{ label: 'Dashboard' }];
  return [{ href: '/admin', label: 'Quản trị' }, { label: item.label }];
}

/** Admin Control Center frame (MASTER PROMPT §22.2): same shell as the HR portal, Admin menu. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const me = useCurrentUser();
  return (
    <ScPortalShell
      groups={ADMIN_SIDEBAR}
      crumbs={crumbsFor(pathname)}
      roleLabel="Quản trị viên"
      avatar={me.data ? initialOf(me.data.fullName) : 'AD'}
      accountName={me.data?.fullName}
      actions={<NotificationBell />}
      loggingOut={logout.isPending}
      onLogout={() => logout.mutate(undefined, { onSettled: () => router.replace('/') })}
    >
      {children}
    </ScPortalShell>
  );
}
