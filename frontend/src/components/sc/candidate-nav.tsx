'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { NavItem } from '@/config/nav';
import { cn } from '@/utils/cn';
import { useMenuKeys } from './use-menu-keys';

/** Items under "Thêm" on desktop (all items are listed in the mobile menu). */
const SECONDARY = new Set(['/skill-trends', '/roadmap', '/assessments', '/assistant']);

export function isCurrentPath(pathname: string, href: string) {
  if (pathname === href) return true;
  // "Hồ sơ" covers the whole Profile & CV workspace (CV page included).
  if (href === '/student/profile' && pathname.startsWith('/student/cv')) return true;
  // "Việc làm" covers the saved jobs list too.
  if (href === '/jobs' && pathname.startsWith('/student/saved')) return true;
  if (href === '/employer') return false;
  return pathname.startsWith(`${href}/`);
}

/**
 * Candidate main menu (Candidate Portal redesign 2026-11-28). Root cause of "logo glued to Việc làm": 8 items at
 * gap-7 in the wide brand font do not fit 1280–1440 px, and a centred overflowing flex row grows to the left. Here the
 * row never overflows: 5 items + "Thêm" (same 1200 px container as the page content, edges aligned). The active underline is ONE element that slides
 * (transform + width, 300 ms) to the active item instead of each link drawing its own bar.
 */
export function CandidateNav({ items, pathname, overlay }: { items: NavItem[]; pathname: string; overlay: boolean }) {
  const navRef = useRef<HTMLElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const active = items.find((i) => isCurrentPath(pathname, i.href));
  const primary = items.filter((i) => !SECONDARY.has(i.href));
  const secondary = items.filter((i) => SECONDARY.has(i.href));

  // Measure the visible active element (the inline link, or "Thêm" when the active item is folded) after layout.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const el = [...nav.querySelectorAll<HTMLElement>('[data-active="true"]')].find((e) => e.offsetParent !== null);
      if (!el) { setBar(null); return; }
      const n = nav.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setBar({ x: r.left - n.left + 12, w: Math.max(0, r.width - 24) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [pathname]);

  useEffect(() => { setMoreOpen(false); }, [pathname]);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  useMenuKeys(moreRef, moreOpen, closeMore);
  useEffect(() => {
    if (!moreOpen) return;
    const outside = (e: PointerEvent) => { if (e.target instanceof Node && !moreRef.current?.contains(e.target)) setMoreOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [moreOpen]);

  const link = (item: NavItem, extra?: string) => {
    const on = active?.href === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        data-active={on || undefined}
        aria-current={on ? 'page' : undefined}
        className={cn(
          'inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 text-[14px] font-medium transition-colors duration-fast ease-sc-std active:scale-[0.98]',
          overlay
            ? cn('text-white/85 hover:bg-white/10 hover:text-white', on && 'text-white')
            : on ? 'font-semibold text-sc-primary' : 'text-slate-600 hover:bg-slate-100 hover:text-sc-primary',
          extra,
        )}
      >
        {item.label}
      </Link>
    );
  };
  const foldedActive = Boolean(active && SECONDARY.has(active.href));

  return (
    <nav ref={navRef} className="relative hidden h-full min-w-0 flex-1 items-center justify-center gap-1 xl:flex" aria-label="Menu chính">
      {primary.map((i) => (i.children?.length
        ? <HoverMenu key={i.href} item={i} on={active?.href === i.href} pathname={pathname} overlay={overlay} />
        : link(i)))}
      {/* Less frequent items under "Thêm": 8 items do not fit beside the logo in the 1200 px container. */}
      {secondary.length > 0 && (
        <div ref={moreRef} className="relative">
          <button
            type="button"
            data-active={foldedActive || undefined}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((o) => !o)}
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setMoreOpen(true); } }}
            className={cn(
              'inline-flex h-10 items-center gap-1 rounded-lg px-3 text-[14px] font-medium transition-colors duration-fast',
              overlay ? 'text-white/85 hover:bg-white/10' : foldedActive ? 'font-semibold text-sc-primary' : 'text-slate-600 hover:bg-slate-100 hover:text-sc-primary',
            )}
          >
            {foldedActive ? active!.label : 'Thêm'}
            <ChevronDown className={cn('h-4 w-4 transition-transform duration-std ease-sc-out', moreOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {moreOpen && (
            <div role="menu" className="absolute left-1/2 top-full z-50 mt-2 w-56 -translate-x-1/2 animate-pop-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-popover">
              {secondary.map((i) => {
                const on = active?.href === i.href;
                return (
                  <Link key={i.href} href={i.href} role="menuitem" aria-current={on ? 'page' : undefined}
                    className={cn('flex rounded-lg px-3 py-2.5 text-[14px] transition-colors duration-fast',
                      on ? 'bg-sc-info-bg font-semibold text-sc-primary' : 'text-slate-700 hover:bg-slate-100 hover:text-sc-primary')}>
                    {i.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
      {/* the sliding active indicator */}
      <span
        aria-hidden="true"
        className={cn('pointer-events-none absolute bottom-0 left-0 h-[3px] rounded-full transition-[transform,width,opacity] duration-smooth ease-sc-out',
          overlay ? 'bg-white' : 'bg-sc-primary', bar ? 'opacity-100' : 'opacity-0')}
        style={{ width: bar?.w ?? 0, transform: `translateX(${bar?.x ?? 0}px)` }}
      />
    </nav>
  );
}

/**
 * A header item with sub-pages ("Hồ sơ & CV" → Hồ sơ, CV): opens on hover (desktop), on click and on keyboard
 * (Enter / ArrowDown); Escape or leaving closes it. The item itself does not navigate, its entries do.
 */
function HoverMenu({ item, on, pathname, overlay }: { item: NavItem; on: boolean; pathname: string; overlay: boolean }) {
  const [open, setOpen] = useState(false);
  const [byKeys, setByKeys] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const close = useCallback(() => setOpen(false), []);
  useMenuKeys(ref, open && byKeys, close);
  const show = () => { clearTimeout(timer.current); setByKeys(false); setOpen(true); };
  const hide = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 120); };

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (e.target instanceof Node && !ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        data-active={on || undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => { if (open && !byKeys) { setByKeys(true); return; } setByKeys(true); setOpen((o) => !o); }}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setByKeys(true); setOpen(true); } }}
        className={cn(
          'inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-lg px-3 text-[14px] font-medium transition-colors duration-fast',
          overlay ? 'text-white/85 hover:bg-white/10' : on ? 'font-semibold text-sc-primary' : 'text-slate-600 hover:bg-slate-100 hover:text-sc-primary',
        )}
      >
        {item.label}
        <ChevronDown className={cn('h-4 w-4 transition-transform duration-std ease-sc-out', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        // pt-2 keeps the pointer inside the hover area between the button and the menu
        <div className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2">
          <div role="menu" className="w-72 animate-pop-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-popover">
            {item.children!.map((c) => {
              const cur = pathname === c.href || pathname.startsWith(`${c.href}/`);
              return (
                <Link key={c.href} href={c.href} role="menuitem" aria-current={cur ? 'page' : undefined}
                  className={cn('block rounded-lg px-3 py-2.5 transition-colors duration-fast',
                    cur ? 'bg-sc-info-bg' : 'hover:bg-slate-100')}>
                  <span className={cn('block text-[14px] font-semibold', cur ? 'text-sc-primary' : 'text-slate-900')}>{c.label}</span>
                  {c.description && <span className="mt-0.5 block text-[12px] text-slate-500">{c.description}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
