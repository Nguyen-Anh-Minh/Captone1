'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, KeyRound, Lock, LockOpen, MoreHorizontal, Pencil, RotateCcw, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { AdminUser, UserAction } from '../types';
import { ACTION_LABEL, availableActions } from './available-actions';
import { useAccountAction } from './use-account-action';

const ICON: Record<UserAction, LucideIcon> = {
  approve: ShieldCheck, unlock: LockOpen, lock: Lock, delete: Trash2, restore: RotateCcw, 'password-reset': KeyRound,
};

/** Per-row action dropdown (Esc / click outside closes it). */
export function UserRowMenu({ user, self, onOpen, onEdit }: { user: AdminUser; self: boolean; onOpen: () => void; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { ask, dialog } = useAccountAction();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (e.target instanceof Node && !ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const actions = availableActions(user, self);
  const item = 'flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] hover:bg-sc-page focus-visible:bg-sc-page focus-visible:outline-none';

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        aria-label={`Thao tác cho ${user.fullName}`}
        className="flex h-9 w-9 items-center justify-center rounded-[10px] text-sc-muted hover:bg-sc-page hover:text-sc-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sc-primary/40">
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-xl border border-sc-line bg-white py-1 shadow-lg animate-fade-up">
          <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onOpen(); }}><Eye className="h-4 w-4 text-sc-muted" /> Xem chi tiết</button>
          {!user.deleted && <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onEdit(); }}><Pencil className="h-4 w-4 text-sc-muted" /> Chỉnh sửa</button>}
          {actions.length > 0 && <div className="my-1 h-px bg-sc-line" />}
          {actions.map((a) => {
            const Icon = ICON[a];
            const danger = a === 'lock' || a === 'delete';
            return (
              <button key={a} role="menuitem" type="button" className={cn(item, danger && 'text-sc-danger-text')} onClick={() => { setOpen(false); ask(user, a); }}>
                <Icon className={cn('h-4 w-4', danger ? 'text-sc-danger-text' : 'text-sc-muted')} /> {ACTION_LABEL[a]}
              </button>
            );
          })}
        </div>
      )}
      {dialog}
    </div>
  );
}
