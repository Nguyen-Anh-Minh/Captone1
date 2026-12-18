'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { useResendVerification, useVerifyEmailToken } from '../api/auth-api';
import { AuthSidePanel } from './auth-side-panel';
import { EmailCodeStep } from './email-code-step';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** /verify-email: the link from the e-mail (?token=) verifies at once; otherwise the 6-digit code for ?email=. */
export function VerifyEmailView() {
  const params = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [asked, setAsked] = useState(!!params.get('email'));
  const [done, setDone] = useState(false);
  const byLink = useVerifyEmailToken();
  const resend = useResendVerification();
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    byLink.mutate(token, { onSuccess: () => setDone(true) });
  }, [token, byLink]);

  function askCode(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return;
    resend.mutate(email.trim(), { onSuccess: () => setAsked(true) });
  }

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <h1 className="text-[32px] font-bold text-sc-primary">Xác minh email</h1>
          {done ? (
            <div role="status" className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
              <p className="text-[14px] text-emerald-900">Email đã được xác minh. Bạn có thể đăng nhập.</p>
              <Link href={`/login${email ? `?email=${encodeURIComponent(email)}` : ''}`} className="inline-flex rounded-[10px] bg-sc-primary px-6 py-2.5 text-[13px] font-bold text-white hover:bg-sc-primary-hover">Đăng nhập</Link>
            </div>
          ) : token && byLink.isPending ? (
            <p className="text-[14px] text-sc-muted">Đang xác minh…</p>
          ) : token && byLink.isError && !asked ? (
            <p role="alert" className="rounded-xl bg-sc-error-bg p-4 text-[14px] text-sc-danger-text">
              Liên kết không hợp lệ hoặc đã hết hạn. Nhập email bên dưới để nhận mã mới.
            </p>
          ) : null}
          {!done && !(token && byLink.isPending) && (asked && EMAIL.test(email.trim()) ? (
            <EmailCodeStep email={email.trim()} onVerified={() => setDone(true)} />
          ) : (
            <form onSubmit={askCode} noValidate className="space-y-3">
              <label htmlFor="ve-email" className="text-[13px] font-semibold text-sc-ink">Email đã đăng ký</label>
              <input id="ve-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@vidu.com"
                className="w-full rounded-[10px] border border-sc-input-line/60 px-3.5 py-2.5 text-sm focus:border-sc-primary focus:outline-none focus:ring-2 focus:ring-sc-primary/15" />
              <button type="submit" disabled={resend.isPending || !EMAIL.test(email.trim())}
                className="h-11 w-full rounded-[10px] bg-sc-primary text-sm font-bold text-white hover:bg-sc-primary-hover disabled:opacity-60">
                {resend.isPending ? 'Đang gửi…' : 'Gửi mã xác minh'}
              </button>
            </form>
          ))}
          <Link href="/login" className="block text-center text-[13px] font-semibold text-sc-primary hover:underline">Quay lại đăng nhập</Link>
        </div>
      </div>
    </div>
  );
}
