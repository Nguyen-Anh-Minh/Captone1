'use client';

import { useEffect, useState } from 'react';

const COOLDOWN_S = 60;

/** "Gửi lại mã" with a 60-second countdown (Core also limits to 3 e-mails per 15 minutes per address). */
export function ResendCodeButton({ onResend, pending, startCooling = true }: { onResend: () => Promise<unknown>; pending: boolean; startCooling?: boolean }) {
  const [left, setLeft] = useState(startCooling ? COOLDOWN_S : 0);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  async function resend() {
    setNote(null);
    try {
      await onResend();
      setNote('Đã gửi mã mới. Mã cũ không còn dùng được.');
      setLeft(COOLDOWN_S);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Không gửi được, thử lại sau.');
    }
  }

  return (
    <div className="text-center text-[13px]">
      <button type="button" onClick={resend} disabled={left > 0 || pending}
        className="font-semibold text-sc-primary hover:underline disabled:cursor-not-allowed disabled:text-sc-muted disabled:no-underline">
        {pending ? 'Đang gửi…' : left > 0 ? `Gửi lại mã sau ${left} giây` : 'Gửi lại mã'}
      </button>
      {note && <p role="status" className="mt-1 text-[12px] text-sc-muted">{note}</p>}
    </div>
  );
}
