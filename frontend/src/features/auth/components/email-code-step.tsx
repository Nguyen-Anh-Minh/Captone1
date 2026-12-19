'use client';

import { useState, type FormEvent } from 'react';
import { MailCheck } from 'lucide-react';
import { useResendVerification, useVerifyEmailCode } from '../api/auth-api';
import { CodeInput } from './code-input';
import { ResendCodeButton } from './resend-code-button';

/**
 * "Xác minh email" (OTP): the 6-digit code sent to the address. Shown right after registration and on /verify-email.
 * `mailSent === false` means Core could not send the e-mail (SMTP down): the user is told to ask for a new code.
 */
export function EmailCodeStep({ email, mailSent = true, onVerified, fromRegistration = false }: {
  email: string; mailSent?: boolean; onVerified: () => void;
  /** After sign-up: Core answers the same for an address that already has an account, and mails its owner instead. */
  fromRegistration?: boolean;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const verify = useVerifyEmailCode();
  const resend = useResendVerification();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return setError('Mã xác nhận gồm 6 chữ số.');
    setError(null);
    verify.mutate({ email, code }, { onSuccess: onVerified, onError: (err) => setError(err.message) });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-sc-surface bg-sc-info-bg/50 p-6">
      <div className="text-center">
        <MailCheck className="mx-auto h-10 w-10 text-sc-primary" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-bold text-sc-primary">Xác minh email</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-sc-muted">
          {mailSent
            ? <>Chúng tôi đã gửi mã 6 chữ số tới <strong className="text-sc-ink">{email}</strong>. Mã có hiệu lực 15 phút. Kiểm tra cả mục Spam/Quảng cáo.</>
            : <>Chưa gửi được email tới <strong className="text-sc-ink">{email}</strong>. Bấm “Gửi lại mã” sau ít phút.</>}
        </p>
        {fromRegistration && mailSent && (
          <p className="mt-2 text-[12px] leading-relaxed text-sc-muted">
            Nếu email này đã có tài khoản, thư sẽ hướng dẫn <a href="/login" className="font-semibold text-sc-primary underline">đăng nhập</a> hoặc
            {' '}<a href="/forgot-password" className="font-semibold text-sc-primary underline">đặt lại mật khẩu</a> thay cho mã.
          </p>
        )}
      </div>
      <label htmlFor="verify-code" className="sr-only">Mã xác nhận</label>
      <CodeInput id="verify-code" value={code} onChange={setCode} invalid={!!error} describedBy={error ? 'verify-err' : undefined} />
      {error && <p id="verify-err" role="alert" className="text-center text-xs text-sc-danger-text">{error}</p>}
      <button type="submit" disabled={verify.isPending || code.length !== 6}
        className="h-11 w-full rounded-[10px] bg-sc-primary text-sm font-bold text-white shadow-md transition-colors hover:bg-sc-primary-hover disabled:opacity-60">
        {verify.isPending ? 'Đang xác minh…' : 'Xác minh'}
      </button>
      <ResendCodeButton onResend={() => resend.mutateAsync(email)} pending={resend.isPending} startCooling={mailSent} />
    </form>
  );
}
