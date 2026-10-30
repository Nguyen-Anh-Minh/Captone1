'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

const MAX_WIDTHS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
};

/** Native <dialog>: focus trap, Esc to close and backdrop handled cleanly. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'lg',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`w-full ${MAX_WIDTHS[maxWidth]} rounded-card border border-border bg-surface p-0 text-main shadow-modal backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs`}
    >
      <div className="flex items-start justify-between border-b border-border px-6 py-4">
        <div>
          <h2 id={titleId} className="text-base font-semibold text-main">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted leading-relaxed">{description}</p>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-control p-1 text-muted hover:bg-slate-100 hover:text-main transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="p-6 text-sm text-main leading-relaxed max-h-[75vh] overflow-y-auto">{children}</div>

      {footer && (
        <div className="flex justify-end gap-2.5 border-t border-border bg-slate-50 px-6 py-3.5 rounded-b-card">
          {footer}
        </div>
      )}
    </dialog>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
            Huỷ bỏ
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">{message}</p>
    </Dialog>
  );
}
