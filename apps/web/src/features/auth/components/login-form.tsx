'use client';

import { useState, type FormEvent, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { getSession, setSession } from '@/lib/auth/session';
import { ROLE_HOME, type Role } from '@/types/role';
import { useLogin } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const login = useLogin();

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  useEffect(() => {
    const session = getSession();
    if (!session) return;
    setSession(session);
    router.replace(safeNext(next) ?? ROLE_HOME[session.role]);
  }, [router, next]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    login.mutate(
      { email: String(form.get('email')), password: String(form.get('password')) },
      { onSuccess: (session) => router.replace(safeNext(next) ?? ROLE_HOME[session.role]) },
    );
  }

  function handleDemoLogin(role: Role) {
    const mockSession = {
      accessToken: 'demo-token-' + role.toLowerCase(),
      refreshToken: 'demo-refresh-' + role.toLowerCase(),
      role,
    };
    setSession(mockSession);
    router.replace(safeNext(next) ?? ROLE_HOME[role]);
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Column: Dark Navy Blue Brand Panel */}
      <div className="md:w-5/12 bg-[#162E6B] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden shrink-0">
        <div className="space-y-8 relative z-10">
          <BrandLogo variant="light" size="md" />

          <div className="space-y-3 pt-6">
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Kết nối đúng người<br />Kiến tạo tương lai
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm">
              Tìm việc dễ dàng hơn với sự hỗ trợ từ AI
            </p>
          </div>
        </div>

        {/* Vector Developer Illustration */}
        <div className="relative mt-8 flex justify-center items-end">
          <div className="relative w-64 h-56 flex items-center justify-center">
            {/* Background glowing circle */}
            <div className="absolute inset-0 rounded-full bg-blue-600/30 scale-95" />
            
            {/* Code tag badges */}
            <div className="absolute left-2 top-8 bg-[#0F204E] text-white font-mono text-xs px-2.5 py-1 rounded-md border border-white/10 shadow-sm">
              &lt;/&gt;
            </div>
            <div className="absolute right-4 top-8 bg-[#0F204E] text-white font-mono text-xs px-2.5 py-1 rounded-md border border-white/10 shadow-sm">
              HTML
            </div>
            <div className="absolute left-6 bottom-10 bg-white/90 text-navy-800 text-[10px] font-bold px-2 py-1 rounded shadow">
              <div className="w-6 h-1.5 bg-blue-500 rounded-full" />
            </div>
            <div className="absolute right-6 bottom-14 bg-white/90 text-navy-800 text-[10px] font-bold px-2 py-1 rounded shadow">
              <div className="w-8 h-1.5 bg-blue-500 rounded-full" />
            </div>

            {/* Developer avatar with laptop */}
            <svg viewBox="0 0 160 160" className="w-40 h-40 relative z-10">
              {/* Head */}
              <circle cx="80" cy="55" r="22" fill="#FBD5B5" />
              {/* Hair */}
              <path d="M58,52 C58,32 102,32 102,52 Z" fill="#1E293B" />
              {/* Glasses */}
              <rect x="68" y="50" width="10" height="7" rx="2" fill="none" stroke="#0F172A" strokeWidth="2" />
              <rect x="82" y="50" width="10" height="7" rx="2" fill="none" stroke="#0F172A" strokeWidth="2" />
              <line x1="78" y1="53" x2="82" y2="53" stroke="#0F172A" strokeWidth="2" />
              {/* Body */}
              <path d="M50,130 C50,90 110,90 110,130 Z" fill="#0F204E" />
              {/* Laptop */}
              <rect x="55" y="115" width="50" height="30" rx="3" fill="#3B82F6" />
              <polygon points="52,145 108,145 114,152 46,152" fill="#1D4ED8" />
              <circle cx="80" cy="130" r="4" fill="#FFFFFF" />
            </svg>
          </div>
        </div>
      </div>

      {/* Right Column: White Login Form */}
      <div className="md:w-7/12 bg-white flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#162E6B]">Đăng nhập</h2>
            <p className="text-xs sm:text-sm text-slate-500">Chào mừng bạn quay trở lại</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Email hoặc số điện thoại</label>
              <input
                id="email"
                name="email"
                type="text"
                defaultValue="nguyenvana@gmail.com"
                placeholder="Nhập email hoặc số điện thoại"
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#162E6B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Mật khẩu</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  defaultValue="Password123"
                  placeholder="Nhập mật khẩu"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 pr-10 focus:border-[#162E6B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#162E6B] accent-[#162E6B]"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>

              <Link href="/forgot-password" className="text-blue-600 hover:underline font-semibold">
                Quên mật khẩu?
              </Link>
            </div>

            {login.error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{authErrorMessage(login.error)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={login.isPending}
              className="w-full rounded-lg bg-[#162E6B] hover:bg-[#0F204E] text-white py-2.5 text-sm font-bold transition-all shadow-md cursor-pointer mt-2"
            >
              {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs text-slate-400 shrink-0">Hoặc đăng nhập với</span>
          </div>

          {/* Social Logins */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleDemoLogin('STUDENT')}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 p-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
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
              onClick={() => handleDemoLogin('STUDENT')}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 p-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              <svg className="h-4 w-4 fill-[#1877F2]" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </button>
          </div>

          <div className="text-center text-xs text-slate-500 pt-2">
            Chưa có tài khoản?{' '}
            <Link href="/register" className="font-bold text-blue-600 hover:underline">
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
