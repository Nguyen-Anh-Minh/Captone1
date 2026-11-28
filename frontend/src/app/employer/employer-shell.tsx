'use client';

import Link from 'next/link';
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
      <CompanyNotice
        suspendedAt={company.data?.suspendedAt ?? null} suspensionReason={company.data?.suspensionReason ?? null}
        infoRequestedAt={company.data?.infoRequestedAt ?? null} infoRequestNote={company.data?.infoRequestNote ?? null}
      />
      {children}
    </ScPortalShell>
  );
}

/** Admin decisions HR must see on every page (MASTER PROMPT §22.5): suspension and request for more information. */
function CompanyNotice({ suspendedAt, suspensionReason, infoRequestedAt, infoRequestNote }: {
  suspendedAt: string | null; suspensionReason: string | null; infoRequestedAt: string | null; infoRequestNote: string | null;
}) {
  if (!suspendedAt && !infoRequestedAt) return null;
  return (
    <div className="mx-4 mt-4 space-y-2 lg:mx-8">
      {suspendedAt && (
        <p role="alert" className="rounded-xl bg-sc-error-bg px-4 py-3 text-[14px] text-sc-danger-text">
          <strong>Doanh nghiệp đang bị tạm ngưng.</strong> {suspensionReason} Các tin tuyển dụng đã tạm đóng; bạn chưa đăng hoặc sửa tin được cho tới khi quản trị viên mở lại.
        </p>
      )}
      {infoRequestedAt && (
        <p role="status" className="rounded-xl bg-sc-info-bg px-4 py-3 text-[14px] text-sc-primary">
          <strong>Quản trị viên yêu cầu bổ sung thông tin:</strong> {infoRequestNote}{' '}
          <Link href="/employer/company" className="font-semibold underline">Cập nhật hồ sơ doanh nghiệp</Link>
        </p>
      )}
    </div>
  );
}
