'use client';

import { useState, type FormEvent, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, User, Building, ShieldCheck } from 'lucide-react';
import { AuthSidePanel } from './auth-side-panel';
import { getSession } from '@/lib/auth/session';
import { ROLE_HOME } from '@/types/role';
import { useLogin } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams ? searchParams.get('next') : null;
  const login = useLogin();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  // If already logged in, redirect
  useEffect(() => {
    const session = getSession();
    if (!session) return;
    router.replace(safeNext(next) ?? ROLE_HOME[session.role]);
  }, [router, next]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setValidationError('Vui lòng nhập email đăng nhập.');
      return;
    }
    if (!password) {
      setValidationError('Vui lòng nhập mật khẩu.');
      return;
    }

    login.mutate(
      { email: trimmedEmail, password },
      {
        onSuccess: (session) => {
          router.replace(safeNext(next) ?? ROLE_HOME[session.role]);
        },
      },
    );
  }

  function quickFill(fillEmail: string, fillPass: string) {
    setEmail(fillEmail);
    setPassword(fillPass);
    setValidationError(null);
    login.reset();
  }

  const activeError = validationError || (login.error ? authErrorMessage(login.error) : null);

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />

      {/* Right Column: White Login Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[440px] space-y-6">
          <div className="space-y-1">
            <h1 className="text-[32px] font-bold text-sc-primary">Đăng nhập</h1>
            <p className="text-[15px] text-sc-muted">Chào mừng bạn quay trở lại!</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-[14px] font-medium text-sc-primary">Email</label>
              <input
                id="email"
                name="email"
                type="text"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError) setValidationError(null);
                  if (login.error) login.reset();
                }}
                placeholder="Nhập email"
                required
                className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-[14px] font-medium text-sc-primary">Mật khẩu</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (validationError) setValidationError(null);
                    if (login.error) login.reset();
                  }}
                  placeholder="Nhập mật khẩu"
                  required
                  className="h-12 w-full rounded-[10px] border border-sc-input-line/60 px-4 pr-11 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-sc-ink/70 hover:text-sc-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[14px]">
              <label className="flex cursor-pointer select-none items-center gap-2 text-sc-primary">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-sc-primary"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>

              <Link href="/forgot-password" className="text-sc-chip-text hover:text-sc-primary hover:underline">
                Quên mật khẩu?
              </Link>
            </div>

            {/* Prominent Error Banner */}
            {activeError && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 font-semibold shadow-xs">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <div className="flex-1">
                  <p>{activeError}</p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={login.isPending}
              className="h-12 w-full cursor-pointer rounded-[10px] bg-sc-primary text-[16px] font-semibold text-white transition-colors hover:bg-sc-primary-hover disabled:opacity-60"
            >
              {login.isPending ? 'Đang kiểm tra đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>

          {/* Quick-fill testing buttons */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
            <span className="text-[11px] font-bold text-slate-600 block">
              Tài khoản demo (dữ liệu mẫu migration 0006 — bấm để điền):
            </span>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => quickFill('student@sscip.local', 'Student@12345')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white rounded-md border border-slate-200 hover:border-blue-400 text-slate-700 font-medium transition-colors shadow-xs"
                title="Sinh viên: student@sscip.local / Student@12345"
              >
                <User className="h-3 w-3 text-blue-600" />
                <span>Sinh viên</span>
              </button>

              <button
                type="button"
                onClick={() => quickFill('hr@sscip.local', 'Business@12345')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white rounded-md border border-slate-200 hover:border-blue-400 text-slate-700 font-medium transition-colors shadow-xs"
                title="Nhà tuyển dụng: hr@sscip.local / Business@12345"
              >
                <Building className="h-3 w-3 text-emerald-600" />
                <span>Tuyển dụng</span>
              </button>

              <button
                type="button"
                onClick={() => quickFill('admin@sscip.local', 'Admin@12345')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white rounded-md border border-slate-200 hover:border-blue-400 text-slate-700 font-medium transition-colors shadow-xs"
                title="Admin: admin@sscip.local / Admin@12345"
              >
                <ShieldCheck className="h-3 w-3 text-amber-600" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-sc-line" />
            <span className="shrink-0 bg-white px-3 text-[14px] text-sc-chip-text">Hoặc đăng nhập với</span>
          </div>

          {/* Social Logins */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled
              title="Chưa hỗ trợ — Core chưa có đăng nhập Google/Facebook (OAuth)"
              className="flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[10px] border border-sc-input-line/60 text-[15px] font-semibold text-sc-primary opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Google</span>
            </button>

            <button
              type="button"
              disabled
              title="Chưa hỗ trợ — Core chưa có đăng nhập Google/Facebook (OAuth)"
              className="flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[10px] border border-sc-input-line/60 text-[15px] font-semibold text-sc-primary opacity-60"
            >
              <svg className="h-4 w-4 fill-[#1877F2]" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </button>
          </div>

          <div className="text-center text-[14px] text-sc-chip-text">
            Chưa có tài khoản?{' '}
            <Link href="/register" className="font-semibold text-sc-primary underline">
              Đăng ký ngay
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}
