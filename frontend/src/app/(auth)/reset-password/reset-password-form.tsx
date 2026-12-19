'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { AuthSidePanel } from '@/features/auth/components/auth-side-panel';
import { useResetPassword } from '@/features/auth/api/auth-api';
import { passwordError } from '@/features/auth/utils/password-policy';

/** ST-23: new password from the one-time e-mailed link (same password rule as registration). */
export function ResetPasswordForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const reset = useResetPassword();

  function submit(e: FormEvent) {
    e.preventDefault();
    const weak = passwordError(password);
    if (weak) return setError(weak);
    if (password !== confirm) return setError('Hai mật khẩu chưa khớp.');
    setError(null);
    reset.mutate({ token, password }, { onError: (err) => setError(err.message) });
  }

  const input = 'w-full rounded-[10px] border border-sc-input-line/60 px-3.5 py-2.5 text-sm text-sc-ink focus:border-sc-primary focus:outline-none focus:ring-2 focus:ring-sc-primary/15';

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <h1 className="text-[32px] font-bold text-sc-primary">Đặt mật khẩu mới</h1>
          {!token ? (
            <p role="alert" className="rounded-xl bg-sc-error-bg p-4 text-[14px] text-sc-danger-text">
              Liên kết thiếu mã xác nhận. Hãy mở đúng liên kết trong email hoặc <Link href="/forgot-password" className="font-semibold underline">yêu cầu liên kết mới</Link>.
            </p>
          ) : reset.isSuccess ? (
            <div role="status" className="space-y-4 rounded-xl border border-sc-surface bg-sc-info-bg p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-sc-primary" aria-hidden="true" />
              <p className="text-[14px] text-sc-ink">Đã đặt mật khẩu mới. Mọi phiên đăng nhập cũ đã được đăng xuất.</p>
              <Link href="/login" className="inline-flex rounded-[10px] bg-sc-primary px-6 py-2.5 text-[13px] font-bold text-white hover:bg-sc-primary-hover">Đăng nhập</Link>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="rp-pass" className="text-[13px] font-semibold text-sc-ink">Mật khẩu mới</label>
                <input id="rp-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rp-confirm" className="text-[13px] font-semibold text-sc-ink">Nhập lại mật khẩu</label>
                <input id="rp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input}
                  aria-invalid={!!error} aria-describedby={error ? 'rp-err' : undefined} />
              </div>
              {error && <p id="rp-err" role="alert" className="text-xs text-sc-danger-text">{error}</p>}
              <button type="submit" disabled={reset.isPending}
                className="w-full rounded-[10px] bg-sc-primary py-2.5 text-sm font-bold text-white shadow-md hover:bg-sc-primary-hover disabled:opacity-60">
                {reset.isPending ? 'Đang lưu…' : 'Đặt mật khẩu'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
