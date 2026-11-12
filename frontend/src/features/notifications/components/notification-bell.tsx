'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useSessionRole } from '@/hooks/use-session-role';
import { cn } from '@/utils/cn';
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from '../api/notifications-api';
import type { AppNotification } from '../types';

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
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!signedIn) return null;
  const count = unread.data ?? 0;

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

      {open && (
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
