'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ToastTone = 'success' | 'danger' | 'info' | 'neutral';
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const DURATION_MS = 4000;

const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null);

const TOAST_STYLES: Record<ToastTone, { container: string; icon: typeof CheckCircle2 }> = {
  success: {
    container: 'bg-surface border-emerald-200 text-main shadow-card',
    icon: CheckCircle2,
  },
  danger: {
    container: 'bg-surface border-rose-200 text-main shadow-card',
    icon: AlertCircle,
  },
  info: {
    container: 'bg-surface border-blue-200 text-main shadow-card',
    icon: Info,
  },
  neutral: {
    container: 'bg-surface border-border text-main shadow-card',
    icon: Info,
  },
};

const ICON_COLORS: Record<ToastTone, string> = {
  success: 'text-emerald-600',
  danger: 'text-rose-600',
  info: 'text-primary',
  neutral: 'text-slate-500',
};

/**
 * Drawers and dialogs are native modal <dialog>s, drawn in the browser's top layer above any z-index: a toast shown
 * while one is open used to appear only after it closed (the "nothing happens, then an error when I leave" bug).
 * The toast list is therefore a manual popover, re-shown on every new toast so it sits on top of an open dialog.
 */
function useTopLayer(el: React.RefObject<HTMLDivElement>, toasts: readonly unknown[]) {
  const visible = toasts.length > 0;
  useEffect(() => {
    const node = el.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!node?.showPopover || !node.hidePopover) return;
    if (!node.hasAttribute('popover')) node.setAttribute('popover', 'manual');
    try {
      if (node.matches(':popover-open')) node.hidePopover();
      if (visible) node.showPopover();
    } catch { /* older browsers: the fixed z-50 position below still applies */ }
  }, [el, toasts, visible]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const container = useRef<HTMLDivElement>(null);
  useTopLayer(container, toasts);

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, DURATION_MS);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast container (bottom-right on desktop, bottom-center on mobile) */}
      <div
        ref={container}
        aria-live="polite"
        className="fixed inset-auto bottom-4 right-4 z-50 m-0 flex h-auto w-full max-w-sm flex-col gap-2 overflow-visible border-0 bg-transparent p-0 px-4 pointer-events-none sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.tone];
          const Icon = style.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-center justify-between gap-3 rounded-card border p-3.5 text-xs font-medium',
                style.container,
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className={cn('h-4 w-4 shrink-0', ICON_COLORS[toast.tone])} strokeWidth={2} />
                <span className="truncate">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded p-1 text-muted hover:text-main transition-colors shrink-0 cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (message: string, tone?: ToastTone) => void {
  const show = useContext(ToastContext);
  if (!show) {
    throw new Error('useToast must be used within a <ToastProvider>');
  }
  return show;
}
