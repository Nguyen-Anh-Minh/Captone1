'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, BellOff, Briefcase, CalendarClock, FileText, Inbox, ShieldCheck, Sparkles } from 'lucide-react';
import { useSessionRole } from '@/hooks/use-session-role';
import { cn } from '@/utils/cn';
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from '../api/notifications-api';
import type { AppNotification } from '../types';
import { toVietnamese } from '../utils/legacy-vi';

/** Chuông thông báo (ST-18): số chưa đọc + 10 thông báo mới nhất; bấm để đánh dấu đã đọc và mở link. */
export function NotificationBell({ className, placement = 'left' }: { className?: string; placement?: 'left' | 'right' }) {
  const router = useRouter();
  const role = useSessionRole();
  const signedIn = role !== null;
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount(signedIn);
  const list = useNotifications(signedIn && open);
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!signedIn) return null;
  const count = unread.data ?? 0;
  // Candidate Portal redesign (2026-11-28) changes the student's bell only; HR / Admin keep the panel below as is.
  const candidate = role === 'STUDENT';

  function select(n: AppNotification) {
    if (!n.readAt) markRead.mutate(n.id);
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  return (
    <div ref={panel} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={count ? `Thông báo, ${count} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-full p-2 text-sc-muted transition-colors hover:bg-sc-surface hover:text-sc-primary"
      >
        <Bell className="h-5 w-5" strokeWidth={1.8} />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-sc-danger-text px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && candidate && (
        <CandidatePanel
          count={count} placement={placement} list={list} onSelect={select}
          onMarkAll={() => markAll.mutate()} marking={markAll.isPending}
        />
      )}
      {open && !candidate && (
        <div
          className={cn(
            'absolute z-50 w-80 rounded-[8px] border border-sc-line bg-white shadow-[0_8px_24px_rgba(21,49,120,0.15)]',
            placement === 'left' ? 'right-0 top-full mt-2' : 'left-0 top-full mt-2',
          )}
        >
          <div className="flex items-center justify-between border-b border-sc-line px-4 py-2.5">
            <span className="text-[15px] font-bold text-sc-ink">Thông báo</span>
            {count > 0 && (
              <button type="button" onClick={() => markAll.mutate()} className="text-xs font-semibold text-sc-primary hover:underline">
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {list.isPending && <li className="px-4 py-6 text-center text-xs text-sc-muted">Đang tải…</li>}
            {list.isError && <li className="px-4 py-6 text-center text-xs text-sc-danger-text">{list.error.message}</li>}
            {list.isSuccess && list.data.length === 0 && <li className="px-4 py-6 text-center text-xs text-sc-muted">Chưa có thông báo.</li>}
            {list.data?.slice(0, 10).map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => select(n)}
                  className={cn('block w-full px-4 py-3 text-left transition-colors hover:bg-sc-surface/40', !n.readAt && 'bg-sc-surface/30')}
                >
                  <span className="block text-[13px] font-semibold text-sc-ink">{n.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-sc-muted">{n.body}</span>
                  <span className="mt-1 block text-[11px] text-sc-muted">{new Date(n.createdAt).toLocaleString('vi-VN')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const TYPE_ICON: Record<string, typeof Bell> = {
  CV_PARSED: FileText, APPLICATION_STATUS: Briefcase, INTERVIEW: CalendarClock, TALENT_INVITED: Sparkles, ACCOUNT: ShieldCheck,
};

function relative(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'Vừa xong';
  if (min < 60) return `${min} phút trước`;
  if (min < 24 * 60) return `${Math.round(min / 60)} giờ trước`;
  if (min < 7 * 24 * 60) return `${Math.round(min / 1440)} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

/** Candidate bell panel: icon per type, unread dot, relative time (full time on hover), Vietnamese text, max viewport. */
function CandidatePanel({ count, placement, list, onSelect, onMarkAll, marking }: {
  count: number; placement: 'left' | 'right'; list: ReturnType<typeof useNotifications>;
  onSelect: (n: AppNotification) => void; onMarkAll: () => void; marking: boolean;
}) {
  return (
    <div
      role="dialog"
      aria-label="Thông báo"
      className={cn(
        'absolute z-50 w-[min(22rem,calc(100vw-2rem))] animate-pop-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-popover',
        placement === 'left' ? 'right-0 top-full mt-2 origin-top-right' : 'left-0 top-full mt-2 origin-top-left',
      )}
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-3">
        <span className="text-[15px] font-semibold text-slate-900">Thông báo{count > 0 && <span className="ml-1.5 text-[13px] font-medium text-slate-500">· {count} chưa đọc</span>}</span>
        {count > 0 && (
          <button type="button" onClick={onMarkAll} disabled={marking} className="rounded-md px-1.5 py-1 text-[12px] font-semibold text-sc-primary transition-colors hover:bg-slate-100 disabled:opacity-50">
            Đánh dấu đã đọc hết
          </button>
        )}
      </div>
      <ul className="max-h-[min(26rem,70vh)] overflow-y-auto overscroll-contain border-t border-slate-100 py-1 [scrollbar-width:thin]">
        {list.isPending && <li className="px-4 py-8 text-center text-[13px] text-slate-500">Đang tải…</li>}
        {list.isError && <li className="px-4 py-8 text-center text-[13px] text-sc-danger-text">Không tải được thông báo.</li>}
        {list.isSuccess && list.data.length === 0 && (
          <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-[13px] text-slate-500">
            <BellOff className="h-6 w-6 text-slate-300" aria-hidden="true" />Chưa có thông báo nào.
          </li>
        )}
        {list.data?.slice(0, 10).map((n) => {
          const Icon = TYPE_ICON[n.type] ?? Inbox;
          const { title, body } = toVietnamese(n);
          const unread = !n.readAt;
          return (
            <li key={n.id}>
              <button type="button" onClick={() => onSelect(n)}
                className="flex w-full gap-3 px-4 py-3 text-left transition-colors duration-fast hover:bg-slate-50 focus-visible:bg-slate-50">
                <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', unread ? 'bg-sc-info-bg text-sc-primary' : 'bg-slate-100 text-slate-500')}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-[13px] leading-snug', unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700')}>{title}</span>
                  <span className="mt-0.5 block text-[12px] leading-relaxed text-slate-600">{body}</span>
                  <time dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString('vi-VN')} className="mt-1 block text-[11px] text-slate-500">{relative(n.createdAt)}</time>
                </span>
                {unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sc-primary" aria-label="Chưa đọc" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
