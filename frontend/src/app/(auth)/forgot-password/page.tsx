'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { AuthSidePanel } from '@/features/auth/components/auth-side-panel';
import { useForgotPassword } from '@/features/auth/api/auth-api';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * ST-23 "Quên mật khẩu": POST /auth/forgot-password. Core answers the same way whether or not the email exists, so this
 * page always shows the same neutral message after a successful call (no account enumeration).
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const forgot = useForgotPassword();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value)) return setError('Vui lòng nhập email hợp lệ.');
    setError(null);
    forgot.mutate(value, { onError: (err) => setError(err.message) });
  }

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="space-y-1">
            <h1 className="text-[32px] font-bold text-sc-primary">Quên mật khẩu</h1>
            <p className="text-[15px] text-sc-muted">Nhập email đăng ký để nhận liên kết đặt lại mật khẩu.</p>
          </div>

          {forgot.isSuccess ? (
            <div role="status" className="space-y-4 rounded-xl border border-sc-surface bg-sc-info-bg p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-sc-primary" aria-hidden="true" />
              <h2 className="text-lg font-bold text-sc-primary">Kiểm tra hộp thư của bạn</h2>
              <p className="text-[13px] leading-relaxed text-sc-muted">
                Nếu <strong>{email.trim()}</strong> là email của một tài khoản đang hoạt động, liên kết đặt lại mật khẩu (hiệu lực 1 giờ,
                dùng một lần) đã được gửi. Mỗi tài khoản nhận tối đa một liên kết mỗi phút.
              </p>
              <Link href="/login" className="inline-flex rounded-[10px] bg-sc-primary px-6 py-2.5 text-[13px] font-bold text-white hover:bg-sc-primary-hover">
                Quay lại đăng nhập
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="text-[13px] font-semibold text-sc-ink">Email</label>
                <input
                  id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@vidu.com" aria-invalid={!!error} aria-describedby={error ? 'forgot-err' : undefined}
                  className="w-full rounded-[10px] border border-sc-input-line/60 px-3.5 py-2.5 text-sm text-sc-ink placeholder:text-sc-placeholder focus:border-sc-primary focus:outline-none focus:ring-2 focus:ring-sc-primary/15"
                />
                {error && <p id="forgot-err" className="text-xs text-sc-danger-text">{error}</p>}
              </div>
              <div className="space-y-2.5 pt-2">
                <button type="submit" disabled={forgot.isPending}
                  className="w-full cursor-pointer rounded-[10px] bg-sc-primary py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-sc-primary-hover disabled:opacity-60">
                  {forgot.isPending ? 'Đang gửi…' : 'Gửi liên kết đặt lại mật khẩu'}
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
