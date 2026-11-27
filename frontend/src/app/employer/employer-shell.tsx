'use client';

import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ScPortalShell, type Crumb } from '@/components/sc/portal-shell';
import { EMPLOYER_CRUMBS, EMPLOYER_SIDEBAR } from '@/config/portal-sidebar';
import { useLogout } from '@/features/auth/api/auth-api';
import { useMyCompany } from '@/features/company/api/company-api';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

/** Breadcrumb from the sidebar (longest matching item) or the detail-page table. */
function crumbsFor(pathname: string): Crumb[] {
  const base: Crumb = { href: '/employer', label: 'Nhà tuyển dụng' };
  const extra = EMPLOYER_CRUMBS.find((c) => c.match.test(pathname));
  if (extra) return [base, ...(extra.parent ? [extra.parent] : []), { label: extra.label }];
  const items = EMPLOYER_SIDEBAR.flatMap((g) => g.items)
    .filter((i) => pathname === i.href || (!i.exact && pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length);
  const item = items[0];
  if (!item || item.href === '/employer') return [{ label: 'Dashboard' }];
  return [base, { label: item.label }];
}

export function EmployerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const company = useMyCompany();
  return (
    <ScPortalShell
      groups={EMPLOYER_SIDEBAR}
      crumbs={crumbsFor(pathname)}
      roleLabel="Nhà tuyển dụng"
      avatar="HR"
      accountName={company.data?.name}
      actions={<NotificationBell />}
      loggingOut={logout.isPending}
      onLogout={() => logout.mutate(undefined, { onSettled: () => router.replace('/') })}
    >
      {children}
    </ScPortalShell>
  );
}
