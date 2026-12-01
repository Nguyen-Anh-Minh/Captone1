'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Right-hand detail panel on a native <dialog> (focus trap, Esc closes, backdrop). Used by the Admin screens. */
export function ScDrawer({ open, title, onClose, children, footer }: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-full max-h-none w-full max-w-[560px] border-l border-sc-line bg-white p-0 shadow-modal backdrop:bg-sc-ink/40 open:animate-fade-up motion-reduce:open:animate-none">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-sc-line px-6 py-4">
          <h2 className="text-[18px] font-bold text-sc-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-sc-muted hover:bg-sc-page hover:text-sc-primary"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{open ? children : null}</div>
        {footer && <div className="flex flex-wrap gap-2 border-t border-sc-line px-6 py-3">{footer}</div>}
      </div>
    </dialog>
  );
}
