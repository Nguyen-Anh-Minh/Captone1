'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, AlertCircle, CheckCircle2, User, Building } from 'lucide-react';
import { AuthSidePanel } from './auth-side-panel';
import { apiClient } from '@/lib/api-client';
import { setSession, type Session } from '@/lib/auth/session';
import { ROLE_HOME } from '@/types/role';
import { useRegister } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';
import { EmailCodeStep } from './email-code-step';
import { PASSWORD_HINT, passwordError } from '../utils/password-policy';
import { GoogleSignInButton } from './google-sign-in-button';

export function RegisterForm() {
  const register = useRegister();
  const [role, setRole] = useState<'STUDENT' | 'BUSINESS'>('STUDENT');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [customError, setCustomError] = useState<string | null>(null);
  const [registeredSuccess, setRegisteredSuccess] = useState(false);
  const [isAutoLoggingIn, setIsAutoLoggingIn] = useState(false);
  /** After registration: the 6-digit code sent to the e-mail must be entered before the account is used (OTP). */
  const [verifyStep, setVerifyStep] = useState<{ mailSent: boolean } | null>(null);

  // Form field states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCustomError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setCustomError('Vui lòng nhập họ và tên hoặc tên đơn vị.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setCustomError('Vui lòng nhập định dạng email hợp lệ (ví dụ: ban@gmail.com).');
      return;
    }
    const weak = passwordError(password, trimmedEmail);
    if (weak) {
      setCustomError(weak);
      return;
    }
    if (password !== confirm) {
      setCustomError('Mật khẩu xác nhận không trùng khớp.');
      return;
    }
    if (!agreeTerms) {
      setCustomError('Vui lòng tích chọn đồng ý với Điều khoản sử dụng và Chính sách bảo mật.');
      return;
    }

    register.mutate(
      { fullName: trimmedName, email: trimmedEmail, password, role },
      {
        onSuccess: (out) => {
          if (out.emailVerified) void signInAfterVerification();
          else setVerifyStep({ mailSent: out.mailSent !== false });
        },
      },
    );
  }

  /** Email verified: sign in with what was just typed (an employer stays PENDING until an Admin approves). */
  async function signInAfterVerification() {
    setVerifyStep(null);
    setRegisteredSuccess(true);
    setIsAutoLoggingIn(true);
    try {
      const session = await apiClient<Session>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      setSession(session);
      // Full navigation: Next may have prefetched the portal while signed out and cached its redirect to /login.
      setTimeout(() => {
        window.location.replace(ROLE_HOME[session.role] || (role === 'BUSINESS' ? '/employer' : '/student'));
      }, 1000);
    } catch {
      setIsAutoLoggingIn(false);
    }
  }

  // Determine active error message to display
  const displayError = customError || (register.error ? authErrorMessage(register.error) : null);

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />

      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[440px] space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-[32px] font-bold text-sc-primary">Tạo tài khoản</h1>
            <p className="text-[15px] text-sc-muted">Đăng ký để trải nghiệm đầy đủ chức năng</p>
          </div>

          {/* Role Segmented Switcher */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-4 text-[15px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setRole('STUDENT');
                  setCustomError(null);
                }}
                className={`h-11 px-3 rounded-[10px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer select-none ${
                  role === 'STUDENT'
                    ? 'border border-sc-title bg-sc-title text-white'
                    : 'border border-sc-input-line/60 bg-white text-sc-title hover:border-sc-title'
                }`}
              >
                <User className="h-4 w-4" />
                <span>Tìm việc</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('BUSINESS');
                  setCustomError(null);
                }}
                className={`h-11 px-3 rounded-[10px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer select-none ${
                  role === 'BUSINESS'
                    ? 'border border-sc-title bg-sc-title text-white'
                    : 'border border-sc-input-line/60 bg-white text-sc-title hover:border-sc-title'
                }`}
              >
                <Building className="h-4 w-4" />
                <span>Tuyển dụng</span>
              </button>
            </div>

            <p className="text-[12px] text-sc-muted">
              {role === 'STUDENT'
                ? 'Đăng ký tài khoản dành cho sinh viên / ứng viên tìm kiếm việc làm & phân tích CV.'
                : 'Đăng ký tài khoản dành cho nhà tuyển dụng đăng tin và tìm kiếm nhân tài.'}
            </p>
          </div>

          {verifyStep ? (
            <EmailCodeStep email={email.trim().toLowerCase()} mailSent={verifyStep.mailSent} onVerified={() => void signInAfterVerification()} fromRegistration />
          ) : registeredSuccess ? (
            <div className="space-y-4 text-center py-6 bg-emerald-50 rounded-xl p-6 border border-emerald-200">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h3 className="font-bold text-emerald-900 text-lg">Đăng ký thành công!</h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                {isAutoLoggingIn
                  ? `Email đã xác minh. Đang tự động đăng nhập vào trang ${role === 'BUSINESS' ? 'Nhà tuyển dụng' : 'Người tìm việc'}…`
                  : role === 'BUSINESS'
                    ? 'Email đã xác minh. Tài khoản nhà tuyển dụng đang chờ quản trị viên duyệt; bạn sẽ nhận thông báo khi được duyệt.'
                    : 'Email đã xác minh. Tài khoản của bạn đã sẵn sàng, hãy đăng nhập.'}
              </p>
              <Link
                href={role === 'BUSINESS' ? '/employer' : '/student'}
                prefetch={false}
                className="inline-block mt-2"
              >
                <button className="h-11 cursor-pointer rounded-[10px] bg-sc-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-sc-primary-hover">
                  Đi đến trang quản lý ngay
                </button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-sc-primary">
                  {role === 'BUSINESS' ? 'Họ tên người đại diện / Tên công ty' : 'Họ và tên'}
                </label>
                <input
                  name="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder={role === 'BUSINESS' ? 'Nhập tên công ty hoặc người đại diện' : 'Nhập họ và tên'}
                  required
                  className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-sc-primary">
                  {role === 'BUSINESS' ? 'Email doanh nghiệp' : 'Email'}
                </label>
                <input
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder={role === 'BUSINESS' ? 'hr@congty.com' : 'Nhập email của bạn'}
                  required
                  className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-sc-primary">Số điện thoại</label>
                <input
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Nhập số điện thoại"
                  className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-sc-primary">Mật khẩu</label>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (customError) setCustomError(null);
                    }}
                    placeholder={`Nhập mật khẩu (${PASSWORD_HINT.toLowerCase()})`}
                    required
                    minLength={8}
                    className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 pr-11 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-sc-ink/70 hover:text-sc-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-sc-primary">Xác nhận mật khẩu</label>
                <div className="relative">
                  <input
                    name="confirm"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      if (customError) setCustomError(null);
                    }}
                    placeholder="Nhập lại mật khẩu"
                    required
                    minLength={8}
                    className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 pr-11 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-sc-ink/70 hover:text-sc-primary"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-1">
                <input
                  type="checkbox"
                  id="agree"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  required
                  className="mt-0.5 h-4 w-4 cursor-pointer accent-sc-primary"
                />
                <label htmlFor="agree" className="cursor-pointer select-none text-[14px] leading-snug text-sc-chip-text">
                  Tôi đồng ý với <span className="text-sc-primary">Điều khoản sử dụng</span> và{' '}
                  <span className="text-sc-primary">Chính sách bảo mật</span>
                </label>
              </div>

              {/* Explicit, high-visibility error display */}
              {displayError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 font-semibold shadow-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <p>{displayError}</p>
                    {displayError.includes('đã được đăng ký') && (
                      <Link href="/login" className="text-blue-700 underline font-bold block text-[11px]">
                        → Chuyển đến trang đăng nhập
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={register.isPending}
                className="h-12 w-full cursor-pointer rounded-[10px] bg-sc-primary text-[16px] font-semibold text-white transition-colors hover:bg-sc-primary-hover disabled:opacity-60"
              >
                {register.isPending ? 'Đang tạo tài khoản…' : 'Đăng ký'}
              </button>

              {/* Google creates a student account (an employer needs company details and Admin approval). */}
              {role === 'STUDENT' && <GoogleSignInButton text="signup_with" />}

              <div className="text-center text-[14px] text-sc-chip-text">
                Đã có tài khoản?{' '}
                <Link href="/login" className="font-semibold text-sc-primary underline">
                  Đăng nhập
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
