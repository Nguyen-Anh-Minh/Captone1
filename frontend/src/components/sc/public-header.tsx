'use client';

import { useEffect, useRef, useState, type ReactNode, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { PORTAL_NAV } from '@/config/nav';
import { getSession, setSession, type Session } from '@/lib/auth/session';
import { ROLE_HOME, type Role } from '@/types/role';
import { cn } from '@/utils/cn';
import { useMenuKeys } from './use-menu-keys';
import { CandidateNav } from './candidate-nav';

export type Portal = 'candidate' | 'employer' | 'admin';

const ROLE_PORTAL: Record<Role, Portal> = {
  STUDENT: 'candidate',
  BUSINESS: 'employer',
  ADMIN: 'admin',
};

const AVATAR_LABEL: Record<Role, string> = {
  STUDENT: 'UV', // ứng viên (candidate), not "sinh viên"
  BUSINESS: 'HR',
  ADMIN: 'AD',
};

function isCurrentPath(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === '/employer') return false;
  return pathname.startsWith(`${href}/`);
}

/** Shared navigation for candidates, HR, and admins. */
export function ScPublicHeader({
  portal = 'candidate',
  actions,
  onLogout,
  loggingOut = false,
}: {
  portal?: Portal;
  actions?: ReactNode;
  onLogout?: () => void;
  loggingOut?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const accountRef = useRef<HTMLDivElement>(null);
  const [session, setSessionState] = useState<Pick<Session, 'role'> | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setSessionState(getSession());

    function onAuthChange() {
      setSessionState(getSession());
      setAccountOpen(false);
    }

    window.addEventListener('auth-change', onAuthChange);
    window.addEventListener('storage', onAuthChange);
    return () => {
      window.removeEventListener('auth-change', onAuthChange);
      window.removeEventListener('storage', onAuthChange);
    };
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    function closeOnOutside(event: PointerEvent) {
      if (event.target instanceof Node && !accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setAccountOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountOpen]);

  useEffect(() => {
    setAccountOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // Figma "1. Trang chủ": on the home page the header sits on the hero photo, transparent with white text.
  const overlay = pathname === '/';
  const currentPortal = session ? ROLE_PORTAL[session.role] : portal;
  // Candidate Portal redesign (2026-11-28) applies to the candidate menu only; HR / Admin keep their header as is.
  const candidate = currentPortal === 'candidate';
  const closeAccount = useCallback(() => setAccountOpen(false), []);
  useMenuKeys(accountRef, candidate && accountOpen, closeAccount);
  const nav = PORTAL_NAV[
    currentPortal === 'candidate' ? 'STUDENT' : currentPortal === 'employer' ? 'BUSINESS' : 'ADMIN'
  ].items;

  function handleLogout() {
    if (onLogout) {
      onLogout();
      setAccountOpen(false);
      return;
    }
    setSession(null);
    setSessionState(null);
    setAccountOpen(false);
    setMobileOpen(false);
    router.push('/');
  }

  const navLinks = nav.map((item) => {
    const active = isCurrentPath(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative inline-flex h-full items-center whitespace-nowrap text-[15px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sc-primary/30 focus-visible:ring-offset-2',
          // Active item: a 2px bar under the label, as on most large corporate sites.
          "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:content-['']",
          overlay
            ? cn('text-white/85 hover:text-white', active ? 'text-white after:bg-white' : 'after:bg-transparent')
            : active
              ? 'font-semibold text-sc-primary after:bg-sc-primary'
              : 'text-sc-primary/75 after:bg-transparent hover:text-sc-primary',
        )}
      >
        {item.label}
      </Link>
    );
  });

  return (
    <header
      className={cn(
        'z-40',
        overlay ? 'absolute inset-x-0 top-0 bg-transparent' : 'sticky top-0 border-b border-sc-line bg-white',
      )}
    >
      <div
        className={cn(
          'mx-auto flex h-[72px] max-w-[1200px] items-center px-4 sm:px-6',
          candidate ? 'gap-6' : 'gap-8',
          overlay && 'border-b border-white/15',
        )}
      >
        <BrandLogo
          variant={overlay ? 'light' : 'dark'}
          size="md"
          labelClassName="hidden sm:inline"
          className="shrink-0 transition-opacity hover:opacity-90"
        />

        {candidate ? (
          <CandidateNav items={nav} pathname={pathname} overlay={overlay} />
        ) : (
          <nav className="hidden h-full min-w-0 flex-1 items-center justify-center gap-7 xl:flex" aria-label="Menu chính">
            {navLinks}
          </nav>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-2.5">
          {session && <span className={cn('contents', overlay && '[&_button]:text-white [&_button:hover]:bg-white/10')}>{actions}</span>}
          {session ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                onKeyDown={(e) => { if (candidate && e.key === 'ArrowDown') { e.preventDefault(); setAccountOpen(true); } }}
                aria-haspopup="menu"
                aria-label="Mở menu tài khoản"
                aria-expanded={accountOpen}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full border-2 bg-sc-surface text-[11px] font-extrabold text-sc-primary shadow-sm transition-all',
                  accountOpen ? 'scale-105 border-sc-primary ring-2 ring-sc-primary/20' : 'border-white ring-1 ring-sc-line hover:scale-105 hover:ring-sc-primary/40',
                )}
              >
                {AVATAR_LABEL[session.role]}
              </button>

              {accountOpen && (
                <div role="menu" className={cn('absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-sc-line bg-white p-2 shadow-xl', candidate && 'animate-pop-in origin-top-right')}>
                  <div className="border-b border-sc-line px-3 py-2">
                    <p className="text-xs font-semibold text-sc-ink">Tài khoản {PORTAL_NAV[session.role].title}</p>
                  </div>
                  <Link
                    href={ROLE_HOME[session.role]}
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-sc-ink transition-colors hover:bg-sc-surface hover:text-sc-primary"
                  >
                    <LayoutDashboard className="h-4 w-4" /> Tổng quan
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-sc-danger-text transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" /> {loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className="hidden h-10 items-center rounded-lg border border-sc-outline/60 bg-white px-4 text-[14px] font-semibold text-sc-primary transition-colors hover:bg-sc-surface sm:inline-flex">
                Đăng nhập
              </Link>
              <Link href="/register" className="inline-flex h-10 items-center rounded-lg bg-sc-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-sc-primary-hover">
                Đăng ký
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className={cn('rounded-lg p-2 transition-colors xl:hidden', overlay ? 'text-white hover:bg-white/10' : 'text-sc-ink hover:bg-sc-surface')}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className={cn('border-t border-sc-line bg-white px-4 py-3 shadow-sm xl:hidden', candidate && 'animate-fade-in')} aria-label="Menu di động">
          {candidate ? (
            <div className="mx-auto grid max-w-3xl grid-cols-2 gap-1 sm:grid-cols-4">
              {nav.flatMap((item) => item.children ?? [item]).map((item) => {
                const on = pathname === item.href || isCurrentPath(pathname, item.href);
                return (
                  <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} aria-current={on ? 'page' : undefined}
                    className={cn('rounded-lg px-3 py-2.5 text-[14px] transition-colors duration-fast',
                      on ? 'bg-sc-info-bg font-semibold text-sc-primary' : 'text-slate-700 hover:bg-slate-100')}>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-2 sm:px-2 [&_a]:h-9 [&_a]:text-sc-ink">{navLinks}</div>
          )}
          {!session && (
            <div className="mx-auto mt-3 flex max-w-7xl gap-2 border-t border-sc-line pt-3 sm:px-2">
              <Link href="/login" onClick={() => setMobileOpen(false)} className="flex-1 rounded-[10px] border border-sc-outline px-4 py-2.5 text-center text-sm font-semibold text-sc-primary">Đăng nhập</Link>
              <Link href="/register" onClick={() => setMobileOpen(false)} className="flex-1 rounded-[10px] border border-sc-outline bg-sc-primary px-4 py-2.5 text-center text-sm font-semibold text-white">Đăng ký</Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
