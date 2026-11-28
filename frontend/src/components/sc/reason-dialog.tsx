'use client';

import { useEffect, useState } from 'react';
import { ScTextarea } from '@/components/sc/field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

/** Confirmation with an optional or required reason (lock, delete). */
export function ReasonDialog({
  open, title, message, reasonLabel, reasonRequired = false, danger = false, confirmLabel, loading = false, onCancel, onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  /** Show the reason box with this label; omit for a plain confirmation. */
  reasonLabel?: string;
  reasonRequired?: boolean;
  danger?: boolean;
  confirmLabel: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) { setReason(''); setTouched(false); } }, [open]);
  const missing = reasonRequired && !reason.trim();

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>Huỷ bỏ</Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" loading={loading}
            onClick={() => { setTouched(true); if (!missing) onConfirm(reason.trim() || undefined); }}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">{message}</p>
      {reasonLabel && (
        <div className="mt-4 space-y-1.5">
          <label htmlFor="reason-dialog-text" className="block text-[13px] font-medium text-sc-primary">{reasonLabel}</label>
          <ScTextarea id="reason-dialog-text" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)}
            aria-invalid={touched && missing} aria-describedby={touched && missing ? 'reason-dialog-err' : undefined} />
          {touched && missing && <p id="reason-dialog-err" className="text-xs text-sc-danger-text">Vui lòng nhập lý do.</p>}
          <p className="text-right text-[11px] text-sc-muted">{reason.length}/500</p>
        </div>
      )}
    </Dialog>
  );
}
