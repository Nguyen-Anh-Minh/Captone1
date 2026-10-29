'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { PORTAL_NAV } from '@/config/nav';
import type { Role } from '@/types/role';
import { cn } from '@/utils/cn';

interface PortalShellProps {
  role: Role;
  /** Who is signed in; supplied by the app layer (shared code does not import features). */
  account?: ReactNode;
  onLogout: () => void;
  loggingOut?: boolean;
  children: ReactNode;
}

/** Sidebar + content frame shared by the Student, Employer and Admin portals. */
export function PortalShell({ role, account, onLogout, loggingOut = false, children }: PortalShellProps) {
  const pathname = usePathname();
  const nav = PORTAL_NAV[role];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Link href="/" className="block font-bold text-primary-600">SMART CAREER</Link>
        <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{nav.title}</p>
        <nav className="mt-6 flex-1 space-y-1">
          {nav.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'block rounded-md px-3 py-2 text-sm',
                pathname === item.href ? 'bg-primary-50 font-medium text-primary-700' : 'text-slate-700 hover:bg-slate-100',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-4">
          {account}
          <button onClick={onLogout} disabled={loggingOut} className="mt-2 text-sm text-slate-500 hover:text-danger disabled:opacity-60">
            {loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
