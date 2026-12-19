'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { AuthSidePanel } from '@/features/auth/components/auth-side-panel';
import { CodeInput } from '@/features/auth/components/code-input';
import { ResendCodeButton } from '@/features/auth/components/resend-code-button';
import { useForgotPassword, useResetPasswordWithCode } from '@/features/auth/api/auth-api';
import { passwordError } from '@/features/auth/utils/password-policy';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INPUT = 'w-full rounded-[10px] border border-sc-input-line/60 px-3.5 py-2.5 text-sm text-sc-ink placeholder:text-sc-placeholder focus:border-sc-primary focus:outline-none focus:ring-2 focus:ring-sc-primary/15';

/**
 * ST-23 "Quên mật khẩu" with a real e-mail: 1) the e-mail → Core sends a 6-digit code (and a link); 2) code + new
 * password. Core answers step 1 the same way whether or not the e-mail exists (no account enumeration).
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const forgot = useForgotPassword();
  const reset = useResetPasswordWithCode();
  const address = email.trim().toLowerCase();

  function askCode(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(address)) return setError('Vui lòng nhập email hợp lệ.');
    setError(null);
    forgot.mutate(address, { onError: (err) => setError(err.message) });
  }

  function setNewPassword(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return setError('Mã xác nhận gồm 6 chữ số.');
    const weak = passwordError(password, address);
    if (weak) return setError(weak);
    if (password !== confirm) return setError('Hai mật khẩu chưa khớp.');
    setError(null);
    reset.mutate({ email: address, code, password }, { onError: (err) => setError(err.message) });
  }

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="space-y-1">
            <h1 className="text-[32px] font-bold text-sc-primary">Quên mật khẩu</h1>
            <p className="text-[15px] text-sc-muted">
              {forgot.isSuccess ? 'Nhập mã 6 chữ số trong email và mật khẩu mới.' : 'Nhập email đăng ký để nhận mã đặt lại mật khẩu.'}
            </p>
          </div>

          {reset.isSuccess ? (
            <div role="status" className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
              <p className="text-[14px] text-emerald-900">Đã đặt mật khẩu mới. Mọi phiên đăng nhập cũ đã được đăng xuất.</p>
              <Link href="/login" className="inline-flex rounded-[10px] bg-sc-primary px-6 py-2.5 text-[13px] font-bold text-white hover:bg-sc-primary-hover">Đăng nhập</Link>
            </div>
          ) : forgot.isSuccess ? (
            <form onSubmit={setNewPassword} noValidate className="space-y-4">
              <p className="rounded-xl bg-sc-info-bg p-3 text-[13px] leading-relaxed text-sc-muted">
                Nếu <strong className="text-sc-ink">{address}</strong> là email của một tài khoản đang hoạt động, mã đã được gửi (hiệu lực 15 phút,
                nhập sai tối đa 5 lần). Kiểm tra cả mục Spam.
              </p>
              <div className="space-y-1.5">
                <label htmlFor="fp-code" className="text-[13px] font-semibold text-sc-ink">Mã xác nhận</label>
                <CodeInput id="fp-code" value={code} onChange={setCode} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fp-pass" className="text-[13px] font-semibold text-sc-ink">Mật khẩu mới</label>
                <input id="fp-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fp-confirm" className="text-[13px] font-semibold text-sc-ink">Nhập lại mật khẩu mới</label>
                <input id="fp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={INPUT} />
              </div>
              {error && <p role="alert" className="text-xs text-sc-danger-text">{error}</p>}
              <button type="submit" disabled={reset.isPending}
                className="w-full rounded-[10px] bg-sc-primary py-2.5 text-sm font-bold text-white shadow-md hover:bg-sc-primary-hover disabled:opacity-60">
                {reset.isPending ? 'Đang lưu…' : 'Đặt mật khẩu mới'}
              </button>
              <ResendCodeButton onResend={() => forgot.mutateAsync(address)} pending={forgot.isPending} />
              <button type="button" onClick={() => { forgot.reset(); setCode(''); setError(null); }} className="block w-full text-center text-[13px] text-sc-muted hover:underline">
                Dùng email khác
              </button>
            </form>
          ) : (
            <form onSubmit={askCode} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="text-[13px] font-semibold text-sc-ink">Email</label>
                <input
                  id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@vidu.com" aria-invalid={!!error} aria-describedby={error ? 'forgot-err' : undefined} className={INPUT}
                />
                {error && <p id="forgot-err" className="text-xs text-sc-danger-text">{error}</p>}
              </div>
              <div className="space-y-2.5 pt-2">
                <button type="submit" disabled={forgot.isPending}
                  className="w-full cursor-pointer rounded-[10px] bg-sc-primary py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-sc-primary-hover disabled:opacity-60">
                  {forgot.isPending ? 'Đang gửi…' : 'Gửi mã đặt lại mật khẩu'}
                </button>
                <Link href="/login" className="block w-full rounded-[10px] border border-sc-input-line/60 bg-white py-2.5 text-center text-sm font-semibold text-sc-ink transition-all hover:bg-sc-page">
                  Quay lại đăng nhập
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
