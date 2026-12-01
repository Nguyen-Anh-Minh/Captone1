'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, ChevronsLeft, ChevronsRight, Home, LogOut, Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import type { SidebarGroup, SidebarItem } from '@/config/portal-sidebar';
import { cn } from '@/utils/cn';

const COLLAPSE_KEY = 'sc.sidebar.collapsed';

function isActive(pathname: string, item: SidebarItem) {
  if (pathname === item.href) return true;
  return !item.exact && pathname.startsWith(`${item.href}/`);
}

export interface Crumb { href?: string; label: string }

/**
 * Shared shell of the HR and Admin portals: collapsible sidebar grouped by task (tooltips when collapsed, drawer on
 * small screens) and a topbar with breadcrumb, notifications and the account menu. Same tokens, logo and buttons as
 * the Student Portal (docs/UI_UX_DESIGN_SYSTEM.md); the Student Portal keeps its top navigation.
 */
export function ScPortalShell({
  groups, crumbs, roleLabel, avatar, accountName, actions, onLogout, loggingOut, children,
}: {
  groups: SidebarGroup[];
  crumbs: Crumb[];
  roleLabel: string;
  avatar: string;
  accountName?: string | null;
  actions?: ReactNode;
  onLogout: () => void;
  loggingOut?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  // DESIGN_SYSTEM §5: sidebar 240px; icon rail from 768 to 1024px; drawer under 768px.
  const [narrow, setNarrow] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  useEffect(() => { setDrawer(false); setMenu(false); }, [pathname]);
  const mini = collapsed || narrow;
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => { if (e.target instanceof Node && !menuRef.current?.contains(e.target)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menu]);

  function toggle() {
    setCollapsed((c) => {
      try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* storage unavailable */ }
      return !c;
    });
  }

  const nav = (mini: boolean) => (
    <nav aria-label="Menu chức năng" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g.title}>
          {mini ? <div className="mx-2 mb-2 h-px bg-white/10" /> : (
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-white/45">{g.title}</p>
          )}
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href} className="group/item relative">
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    aria-label={mini ? item.label : undefined}
                    className={cn(
                      'flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-medium transition-colors',
                      mini && 'justify-center px-0',
                      active ? 'bg-white text-sc-primary shadow-sm' : 'text-white/80 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                    {!mini && <span className="truncate">{item.label}</span>}
                  </Link>
                  {mini && (
                    <span role="tooltip" className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-sc-ink px-2.5 py-1.5 text-[12px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/item:opacity-100 group-focus-within/item:opacity-100">
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-sc-page">
      {/* Desktop sidebar */}
      <aside className={cn(
        'sticky top-0 z-30 hidden h-screen shrink-0 flex-col bg-sc-primary transition-[width] duration-200 md:flex',
        mini ? 'w-[76px]' : 'w-[240px]',
      )}>
        <div className={cn('flex h-[72px] items-center border-b border-white/10 px-4', mini && 'justify-center px-0')}>
          {mini
            ? <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[13px] font-extrabold text-sc-primary">SC</span>
            : <BrandLogo variant="light" size="sm" />}
        </div>
        {nav(mini)}
        {!narrow && <button
          type="button" onClick={toggle}
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="m-3 flex h-10 items-center justify-center gap-2 rounded-[10px] text-[13px] font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Thu gọn</>}
        </button>}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" aria-label="Đóng menu" onClick={() => setDrawer(false)} className="absolute inset-0 bg-sc-ink/40" />
          <aside className="relative flex h-full w-[272px] animate-fade-up flex-col bg-sc-primary">
            <div className="flex h-[64px] items-center justify-between border-b border-white/10 px-4">
              <BrandLogo variant="light" size="sm" />
              <button type="button" onClick={() => setDrawer(false)} aria-label="Đóng menu" className="rounded-lg p-2 text-white hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-[64px] items-center gap-3 border-b border-sc-line bg-white/95 px-4 backdrop-blur sm:px-6 lg:h-[72px]">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Mở menu" className="rounded-lg p-2 text-sc-primary hover:bg-sc-surface md:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex items-center gap-1.5 text-[13px] text-sc-muted">
              <li><Link href="/" aria-label="Trang chủ" className="hover:text-sc-primary"><Home className="h-4 w-4" /></Link></li>
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {c.href && i < crumbs.length - 1
                    ? <Link href={c.href} className="truncate hover:text-sc-primary">{c.label}</Link>
                    : <span className="truncate font-semibold text-sc-ink" aria-current="page">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <div className="relative" ref={menuRef}>
              <button
                type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="Mở menu tài khoản"
                className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-sc-surface/60"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-sc-surface text-[11px] font-extrabold text-sc-primary ring-1 ring-sc-line">
                  {avatar}
                </span>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[160px] truncate text-[13px] font-semibold text-sc-ink">{accountName || roleLabel}</span>
                  <span className="block text-[11px] text-sc-muted">{roleLabel}</span>
                </span>
              </button>
              {menu && (
                <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-sc-line bg-white p-2 shadow-xl">
                  <p className="border-b border-sc-line px-3 py-2 text-xs font-semibold text-sc-ink">Tài khoản {roleLabel}</p>
                  <Link href="/" className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-sc-ink hover:bg-sc-surface hover:text-sc-primary">
                    <Home className="h-4 w-4" /> Trang chủ Smart Career
                  </Link>
                  <button
                    type="button" onClick={onLogout} disabled={loggingOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-sc-danger-text hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" /> {loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="w-full min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
