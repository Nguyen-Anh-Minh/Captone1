'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { PORTAL_NAV } from '@/config/nav';
import { setSession } from '@/lib/auth/session';
import type { Role } from '@/types/role';
import { cn } from '@/utils/cn';

/** Sidebar + content frame shared by the Student, Employer and Admin portals. */
export function PortalShell({ role, children }: { role: Role; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = PORTAL_NAV[role];

  function logout() {
    setSession(null);
    router.replace('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white p-4 md:block">
        <Link href="/" className="block font-bold text-primary-600">SMART CAREER</Link>
        <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{nav.title}</p>
        <nav className="mt-6 space-y-1">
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
        <button onClick={logout} className="mt-8 text-sm text-slate-500 hover:text-danger">Đăng xuất</button>
      </aside>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
